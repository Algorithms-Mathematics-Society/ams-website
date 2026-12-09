import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { createTokens, createConfirmation, createManageStore } from './lifecycle.js';
import { createSignupStore } from './store.js';
import { createMailWorker } from './mail-worker.js';
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run only with local Firestore emulator');
const app=initializeApp({projectId:`demo-updates-${randomUUID().slice(0,8)}`},'lifecycle-test');
const db=getFirestore(app);
test('real Firestore: atomic outbox, concurrent signup, confirmation, preferences and suppression',async()=>{
 try {
  const tokens=createTokens({key:()=> 'emulator-signing-secret-only'.repeat(2)});
  const save=createSignupStore({db,Timestamp,rateLimitKey:()=> 'emulator-rate-only',prepareConfirmation:createConfirmation({tokens})});
  const manage=createManageStore({db,Timestamp,tokens});
  const signup={name:'Emulator only',email:`${randomUUID()}@example.test`,topics:['ascent','derive'],consentVersion:'test',consentText:'test'};
  const outcomes=await Promise.allSettled(Array.from({length:4},(_,i)=>save(signup,`ip-${i}`)));
  assert(outcomes.some(x=>x.status==='fulfilled'));
  for(const result of outcomes) if(result.status==='rejected')assert.equal(result.reason.code,10);
  const jobs=await db.collection('updateMailJobs').get();assert.equal(jobs.size,1);
  const job=jobs.docs[0];const payload=job.data();const capabilities=[...payload.message.text.matchAll(/#token=([^\s]+)/g)].map(m=>m[1]);
  const confirm=capabilities.find(t=>tokens.verify(t).purpose==='confirm');const management=capabilities.find(t=>tokens.verify(t).purpose==='manage');
  const sent=[];const worker=createMailWorker({db,send:async(message,id)=>{sent.push(id);return 'mock-provider-id';}});
  await worker(job.id);await worker(job.id);assert.equal(sent.length,1);assert.equal((await job.ref.get()).data().message,undefined);
  const result=await manage({action:'confirm',token:confirm});assert.equal(result.status,'subscribed');
  await manage({action:'preferences',token:management,topic:'derive'});
  const ref=db.collection('updateSubscribers').doc(createHash('sha256').update(signup.email).digest('hex'));
  assert.deepEqual((await ref.get()).data().topics,['derive']);
  await manage({action:'unsubscribe',token:management});await manage({action:'unsubscribe',token:management});
  await assert.rejects(manage({action:'confirm',token:confirm}),{code:'invalid_link'});
  await save(signup,'after-removal');const removed=(await ref.get()).data();assert.equal(removed.status,'suppressed');assert.equal(removed.email,undefined);
 } finally { await db.terminate();await deleteApp(app); }
});
