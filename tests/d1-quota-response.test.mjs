import test from 'node:test';import assert from 'node:assert/strict';import {serveApi,isD1QuotaFailure} from '../v4/api-response.mjs';
test('D1 daily quota produces safe 503 with bounded retry hint, not a generic 500',async()=>{
 const message="Your account has exceeded D1's free tier daily row read limit. private fixture";
 assert.equal(isD1QuotaFailure(Error(message)),true);
 const logs=[];const r=await serveApi(new Request('https://fixture.invalid/api/orders'),{},async()=>{throw Error(message);},x=>logs.push(x));
 assert.equal(r.status,503);const b=await r.json();assert.equal(b.code,'D1_DAILY_QUOTA_EXHAUSTED');assert.ok(Number(r.headers.get('retry-after'))>=60);assert.ok(Number(r.headers.get('retry-after'))<=86400);assert.equal(logs[0].reason,'D1_DAILY_QUOTA_EXHAUSTED');assert.ok(!JSON.stringify([logs,b]).includes('private fixture'));
});
test('unrelated database errors remain failures, never fake success',async()=>{const r=await serveApi(new Request('https://fixture.invalid/api/orders'),{},async()=>{throw Error('SQLITE_ERROR: private fixture');},()=>{});assert.equal(r.status,500);assert.equal((await r.json()).code,undefined);});
