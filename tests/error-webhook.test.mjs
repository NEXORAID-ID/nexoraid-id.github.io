import test from 'node:test';
import assert from 'node:assert/strict';
import {createReporter} from '../v4/error-webhook.mjs';

const url='https://discord.com/api/webhooks/123456789012345678/fake-token';
test('disabled or invalid destination never calls fetch',async()=>{
 let calls=0;const report=createReporter({fetcher:async()=>{calls++;return {ok:true}}});
 assert.equal(await report('https://example.com/api/webhooks/123456789012345678/fake-token',{source:'WEB'}),false);
 assert.equal(await report('',{source:'BOT'}),false);assert.equal(calls,0);
});
test('safe embed, deduplication, cooldown and secret exclusion',async()=>{
 let calls=[],now=100000;const report=createReporter({clock:()=>now,fetcher:async(u,o)=>{calls.push(JSON.parse(o.body));return {ok:true,status:204}}});
 const data={source:'BOT',level:'ERROR',category:'tickets',message:'private-token',requestId:'private-id'};
 assert.equal(await report(url,data),true);assert.equal(await report(url,data),false);
 assert.deepEqual(calls[0].allowed_mentions,{parse:[]});assert.equal(JSON.stringify(calls[0]).includes('private-'),false);
 now+=60001;assert.equal(await report(url,data),true);
});
test('webhook failure and 429 do not propagate',async()=>{
 let now=100000,calls=0;const report=createReporter({clock:()=>now,fetcher:async()=>{calls++;return {ok:false,status:429,headers:{get:()=> '60'}}}});
 assert.equal(await report(url,{source:'WEB',category:'api'}),false);assert.equal(await report(url,{source:'WEB',category:'checkout'}),false);assert.equal(calls,1);
 const failing=createReporter({fetcher:async()=>{throw Error('network')}});
 assert.equal(await failing(url,{source:'BOT'}),false);
});
