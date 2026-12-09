import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createTokens, createConfirmation, createManageStore, createManageHandler, CONFIRM_MS, MANAGE_MS } from './lifecycle.js';
import { createSignupStore } from './store.js';
import { createSignupHandler } from './signup.js';
import { databaseFixture } from './test-fixture.js';
const signup = { name: 'Asha', email: 'asha@example.com', topics: ['ascent', 'derive'], consentVersion: 'test', consentText: 'test' };
const id = createHash('sha256').update(signup.email).digest('hex');
const ref = `updateSubscribers/${id}`;
function fixture() {
  const f = databaseFixture(); let time = 1000;
  const tokens = createTokens({ key: () => 'test-signing-key-'.repeat(3), now: () => time });
  const save = createSignupStore({ ...f, now: () => time, rateLimitKey: () => 'rate-key', prepareConfirmation: createConfirmation({ tokens }) });
  const manage = createManageStore({ ...f, tokens, now: () => time });
  const links = () => {
    const jobs = [...f.docs].filter(([key]) => key.startsWith('updateMailJobs/'));
    const text = jobs.at(-1)?.[1].message.text;
    const values = [...text.matchAll(/#token=([^\s]+)/g)].map(m => m[1]);
    return Object.fromEntries(values.map(token => [tokens.verify(token).purpose, token]));
  };
  return { ...f, tokens, save, manage, links, advance: value => { time = value; } };
}
test('signed capabilities reject tampering, expiry, wrong key and malformed data', () => {
  const f = fixture(); const token = f.tokens.issue(id, 'confirm', 'a'.repeat(32));
  assert.equal(f.tokens.verify(token).purpose, 'confirm');
  for (const value of ['', 'bad', token+'x', token.replace(/.$/, '!'), null, 'x'.repeat(2000)]) assert.throws(() => f.tokens.verify(value), { code: 'invalid_link' });
  const other = createTokens({ key: () => 'other-key'.repeat(8), now: () => 1000 });
  assert.throws(() => other.verify(token), { code: 'invalid_link' });
  f.advance(1000+CONFIRM_MS); assert.throws(() => f.tokens.verify(token), { code: 'expired_link' });
  const invalid = f.tokens.issue('not-an-id', 'confirm', 'a'.repeat(32)); assert.throws(() => f.tokens.verify(invalid), { code: 'invalid_link' });
});
test('signup atomically creates one immutable message; concurrent repeats preserve consent and respect cooldown', async () => {
  const f = fixture(); await Promise.all(Array.from({length: 8}, (_,i) => f.save(signup, `ip${i}`)));
  assert.equal([...f.docs.keys()].filter(k=>k.startsWith('updateMailJobs/')).length, 1);
  const original = structuredClone(f.docs.get(ref)); const links = f.links();
  await f.save({...signup, name:'attacker',topics:['derive']},'ip'); assert.deepEqual(f.docs.get(ref), original);
  f.advance(3601000); await f.save({...signup,name:'attacker',topics:['derive']},'ip');
  assert.equal([...f.docs.keys()].filter(k=>k.startsWith('updateMailJobs/')).length, 2);
  assert.equal(f.docs.get(ref).name, 'Asha'); assert.deepEqual(f.docs.get(ref).topics, signup.topics);
  // Resending cannot invalidate an owner's still-valid link.
  assert.equal((await f.manage({action:'inspect',token:links.confirm})).status,'requested');
});
test('legacy requested record receives confirmation only when it makes a new request', async () => {
  const f=fixture(); f.docs.set(ref,{...signup,status:'requested',emailVerified:false,createdAt:12,consentAt:12});
  assert.equal([...f.docs.keys()].filter(k=>k.startsWith('updateMailJobs/')).length,0);
  await f.save(signup,'ip'); assert(f.links().confirm); assert.equal(f.docs.get(ref).consentAt,12);
});
test('confirmation requires explicit correct capability; inspect does not mutate; replay cannot reconfirm',async()=>{
  const f=fixture(); await f.save(signup,'ip'); const links=f.links(); const before=structuredClone(f.docs.get(ref));
  assert.equal((await f.manage({action:'inspect',token:links.confirm})).status,'requested'); assert.deepEqual(f.docs.get(ref),before);
  await assert.rejects(f.manage({action:'confirm',token:links.manage}),{code:'invalid_link'});
  await assert.rejects(f.manage({action:'preferences',token:links.manage,topic:'derive'}),{code:'invalid_link'});
  const outcomes=await Promise.allSettled([f.manage({action:'confirm',token:links.confirm}),f.manage({action:'confirm',token:links.confirm})]);
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  const confirmed=outcomes.find(x=>x.status==='fulfilled').value; assert.equal(f.docs.get(ref).emailVerified,true); assert.equal(confirmed.status,'subscribed');
  await assert.rejects(f.manage({action:'confirm',token:links.confirm}),{code:'invalid_link'});
  assert.equal((await f.manage({action:'inspect',token:links.manage})).status,'subscribed');
  await f.manage({action:'preferences',token:confirmed.token,topic:'derive'}); assert.deepEqual(f.docs.get(ref).topics,['derive']);
  await assert.rejects(f.manage({action:'preferences',token:confirmed.token,topic:'invalid'}),{code:'invalid_request'});
});
test('unsubscribe is idempotent, clears PII and revokes other capabilities; signup cannot resurrect',async()=>{
  const f=fixture(); await f.save(signup,'ip'); const links=f.links(); const confirmed=await f.manage({action:'confirm',token:links.confirm});
  assert.equal((await f.manage({action:'unsubscribe',token:confirmed.token})).status,'suppressed');
  assert.equal((await f.manage({action:'unsubscribe',token:confirmed.token})).status,'suppressed');
  const stored=f.docs.get(ref); for(const key of ['email','name','topics','managementNonce','confirmationNonce','consentText']) assert.equal(stored[key],undefined);
  for(const action of ['confirm','preferences']) await assert.rejects(f.manage({action,token:links.confirm,topic:'both'}),{code:'invalid_link'});
  await assert.rejects(f.manage({action:'preferences',token:confirmed.token,topic:'both'}),{code:'invalid_link'});
  f.advance(7201000); await f.save(signup,'ip'); assert.deepEqual(f.docs.get(ref),stored); assert.equal([...f.docs.keys()].filter(k=>k.startsWith('updateMailJobs/')).length,1);
});
test('pending owner can remove request without activating it',async()=>{
  const f=fixture(); await f.save(signup,'ip'); const links=f.links(); await f.manage({action:'unsubscribe',token:links.manage});
  await assert.rejects(f.manage({action:'confirm',token:links.confirm}),{code:'invalid_link'});
  assert.equal(f.docs.get(ref).status,'suppressed');
});
test('subscribed repeat sends management recovery only and preserves all profile/consent/preferences',async()=>{
  const f=fixture(); await f.save(signup,'ip'); const confirmed=await f.manage({action:'confirm',token:f.links().confirm}); await f.manage({action:'preferences',token:confirmed.token,topic:'derive'});
  const original=structuredClone(f.docs.get(ref)); f.advance(1000+MANAGE_MS); await f.save({...signup,name:'changed'},'ip');
  assert.equal(f.links().confirm,undefined); assert(f.links().manage); assert.deepEqual({...f.docs.get(ref),lastMailAt:original.lastMailAt},original);
  assert.equal((await f.manage({action:'inspect',token:f.links().manage})).status,'subscribed');
});
test('cross-subscriber and stale capabilities fail',async()=>{
  const f=fixture(); await f.save(signup,'ip');
  for(const token of [f.tokens.issue('b'.repeat(64),'confirm','a'.repeat(32)),f.tokens.issue(id,'confirm','a'.repeat(32))]) await assert.rejects(f.manage({action:'inspect',token}),{code:'invalid_link'});
});
async function invoke(handler, overrides={}) {
  const result={code:200}; const res={set(){return this;},status(code){result.code=code;return this;},json(body){result.body=body;return this;}};
  await handler({method:'POST',get:()=> 'https://www.amshq.in',is:()=>true,rawBody:{length:200},body:{},...overrides},res);return result;
}
test('management rejects unsafe HTTP requests before inspecting capabilities',async()=>{
  let calls=0; const handler=createManageHandler({allowedOrigins:['https://www.amshq.in'],manage:async()=>{calls++;return{status:'requested'};}});
  for(const overrides of [{method:'GET'},{get:()=> 'https://evil.test'},{is:()=>false},{rawBody:{length:5000}},{body:[]}]) assert((await invoke(handler,overrides)).code>=400);
  assert.equal(calls,0);
});
test('management returns stable token errors and hides internal exceptions',async()=>{
  for(const [code,status] of [['expired_link',410],['invalid_link',400],['private secret',503]]){
    const handler=createManageHandler({allowedOrigins:['https://www.amshq.in'],manage:async()=>{throw Object.assign(new Error('private details'),{code});}});
    const r=await invoke(handler);assert.equal(r.code,status);assert(!JSON.stringify(r).includes('private'));
  }
});
test('signup missing or ambiguous verifier fails closed',async()=>{
  const body={name:'A',email:'a@example.com',topic:'both',consent:true,consentVersion:'2026-11-01'};
  for(const verifier of [undefined,async()=>undefined,async()=>false]){
    const handler=createSignupHandler({allowedOrigins:['https://www.amshq.in'],save:async()=>assert.fail('no write'),...(verifier?{verifyAttestation:verifier}:{})});
    assert.equal((await invoke(handler,{body})).code,403);
  }
});
