import test from 'node:test';
import assert from 'node:assert/strict';
import { createMailWorker, createResendSender } from './mail-worker.js';
import { databaseFixture } from './test-fixture.js';
const ref='updateMailJobs/job';
function fixture(send) {
  const f=databaseFixture();let time=1000;
  f.docs.set('updateSubscribers/owner',{status:'requested',managementNonce:'nonce'});
  f.docs.set(ref,{subscriberId:'owner',managementNonce:'nonce',createdMs:1000,status:'queued',attempts:0,message:{from:'AMS <sender@example.com>',to:['owner@example.com'],text:'private capability'}});
  const worker=createMailWorker({db:f.db,send,now:()=>time}); return {...f,worker,advance:value=>{time=value;}};
}
test('delivery succeeds once and scrubs recipient/capability after success',async()=>{
  let sends=0;const f=fixture(async()=>{sends++;return 'message-id';});await f.worker('job');await f.worker('job');
  assert.equal(sends,1);assert.equal(f.docs.get(ref).status,'sent');assert.equal(f.docs.get(ref).messageId,'message-id');assert.equal(f.docs.get(ref).message,undefined);assert.equal(f.docs.get(ref).subscriberId,undefined);
});
test('concurrent delivery leases prevent simultaneous sending',async()=>{
  let resolve,start;const started=new Promise(r=>{start=r;});const blocker=new Promise(r=>{resolve=r;});let sends=0;
  const f=fixture(async()=>{sends++;start();await blocker;return 'id';});const first=f.worker('job');await started;
  await assert.rejects(f.worker('job'),/leased/);resolve();await first;assert.equal(sends,1);
});
test('transient failure retains immutable message and retries with same idempotency identity',async()=>{
  const calls=[];const f=fixture(async(message,id)=>{calls.push({message:structuredClone(message),id});if(calls.length===1)throw new Error('offline');return 'id';});
  await assert.rejects(f.worker('job'),/retry/);assert.equal(f.docs.get(ref).status,'queued');await f.worker('job');
  assert.deepEqual(calls[0],calls[1]);assert.equal(f.docs.get(ref).status,'sent');
});
test('permanent failure and retry expiry scrub message; no sending after idempotency window',async()=>{
  const f=fixture(async()=>{throw Object.assign(new Error('bad recipient'),{permanent:true});});await f.worker('job');assert.equal(f.docs.get(ref).status,'failed');assert.equal(f.docs.get(ref).message,undefined);
  const expired=fixture(async()=>assert.fail('expired send'));expired.advance(1000+23*3600_000);await expired.worker('job');assert.equal(expired.docs.get(ref).status,'failed');assert.equal(expired.docs.get(ref).message,undefined);
});
test('unsubscribe and invalidation cancel queued jobs before sending',async()=>{
  for(const owner of [{status:'suppressed'},{status:'requested',managementNonce:'new'}]){
    const f=fixture(async()=>assert.fail('must not mail'));f.docs.set('updateSubscribers/owner',owner);await f.worker('job');assert.equal(f.docs.get(ref).status,'cancelled');assert.equal(f.docs.get(ref).message,undefined);
  }
});
test('expired worker lease safely retries same immutable job',async()=>{
  const calls=[];const f=fixture(async(message,id)=>{calls.push(id);return 'id';});f.docs.set(ref,{...f.docs.get(ref),status:'sending',lease:'old',leaseUntil:1001});f.advance(1002);await f.worker('job');assert.deepEqual(calls,['job']);assert.equal(f.docs.get(ref).status,'sent');
});
test('provider uses fixed endpoint, bounded request and stable idempotency without exposing response errors',async()=>{
  const requests=[];const sender=createResendSender({apiKey:()=> 'unit-test',fetchImpl:async(url,options)=>{requests.push({url,options});return{ok:true,json:async()=>({id:'123'})};}});
  assert.equal(await sender({text:'hello'},'job-id'),'123');assert.equal(requests[0].url,'https://api.resend.com/emails');assert.equal(requests[0].options.headers['Idempotency-Key'],'ams-updates/job-id');assert(requests[0].options.signal);
  for(const [status,permanent] of [[400,true],[401,true],[429,false],[503,false],[409,false]]){
    const fail=createResendSender({apiKey:()=> 'test',fetchImpl:async()=>({ok:false,status,json:async()=>assert.fail('no private error read')})});
    await assert.rejects(fail({},'job'),e=>e.permanent===permanent);
  }
});
test('crash after provider acceptance retries same message key after lease expiry',async()=>{
  const calls=[];const f=fixture(async(message,id)=>{calls.push({message:structuredClone(message),id});return 'id';});
  const original=f.db.runTransaction.bind(f.db);let transactions=0;
  f.db.runTransaction=fn=>{transactions++;if(transactions===2)throw new Error('database unavailable after send');return original(fn);};
  await assert.rejects(f.worker('job'),/database unavailable/);assert.equal(f.docs.get(ref).status,'sending');
  f.advance(100000);await f.worker('job');assert.deepEqual(calls[0],calls[1]);assert.equal(f.docs.get(ref).status,'sent');
});
test('provider timeout retries without losing message and terminal cleanup retains TTL',async()=>{
  let attempts=0;const f=fixture(async()=>{if(++attempts===1)throw new DOMException('Timed out','TimeoutError');return 'id';});
  f.docs.set(ref,{...f.docs.get(ref),expiresAt:700000000});
  await assert.rejects(f.worker('job'),/retry/);assert(f.docs.get(ref).message);await f.worker('job');assert.equal(f.docs.get(ref).expiresAt,700000000);assert.equal(f.docs.get(ref).message,undefined);
});
