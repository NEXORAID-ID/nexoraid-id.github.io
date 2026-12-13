import test from 'node:test';
import assert from 'node:assert/strict';
import {createReporter,classifyWebError,reportWebError,reportFrontendError} from '../v4/error-webhook.mjs';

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

test('only provider OAuth redirects alert; user cancellations and intentional maintenance do not',()=>{
 const req=new Request('https://example.test/api/auth/callback?code=private');
 const redirect=code=>new Response(null,{status:303,headers:{location:'/portal.html?login_error='+code}});
 assert.equal(classifyWebError(req,redirect('token_transport')).category,'oauth');
 assert.equal(classifyWebError(req,redirect('access_denied')),null);
 assert.equal(classifyWebError(req,redirect('invalid_state')),null);
 assert.equal(classifyWebError(req,new Response(null,{status:503}),true),null);
 assert.equal(classifyWebError(new Request('https://example.test/api/health'),new Response(null,{status:503}),true).status,503);
 assert.equal(JSON.stringify(classifyWebError(req,redirect('identity_error'))).includes('private'),false);
});
test('webhook is deferred, isolated and skipped without execution context',async()=>{
 let task,calls=0;
 const req=new Request('https://example.test/api/checkout',{method:'POST'});
 const response=new Response(null,{status:500});
 const env={NEXORAID_WEB_ERROR_WEBHOOK_URL:url};
 const send=async()=>{calls++;throw Error('offline')};
 reportWebError(env,req,response,null,send);assert.equal(calls,0);
 reportWebError(env,req,response,{waitUntil(t){task=t}},send);
 assert.equal(await task,false);assert.equal(calls,1);
 reportWebError(env,req,response,{waitUntil(){throw Error('context')}},send);
});

test('frontend monitoring allows only fixed same-origin no-body signals and never forwards user data',async()=>{
 const origin='https://example.test',keys=[],events=[],tasks=[];
 const env={PUBLIC_ORIGIN:origin,NEXORAID_WEB_ERROR_WEBHOOK_URL:url,PUBLIC_CATALOG_LIMIT:{limit:async({key})=>{keys.push(key);return {success:true};}}};
 const request=(kind='js',overrides={},body)=>new Request(origin+'/api/diagnostics/frontend-'+kind,{method:'POST',body,headers:{origin,'sec-fetch-site':'same-origin','cf-connecting-ip':'192.0.2.9',...overrides}});
 const ctx={waitUntil:t=>tasks.push(t)},send=async(_,e)=>events.push(e);
 for(const kind of ['js','promise','script'])assert.equal((await reportFrontendError(request(kind),env,ctx,send)).status,204);
 await Promise.all(tasks);
 assert.deepEqual(events.map(e=>e.category),['frontend_js','frontend_promise','frontend_script']);
 assert.ok(keys.every(k=>/^frontend:[a-f0-9]{64}$/.test(k)));assert.ok(!JSON.stringify(events).includes('192.0.2.9'));
 assert.equal((await reportFrontendError(request('js',{},'private content'),env,ctx,send)).status,400);
 assert.equal((await reportFrontendError(request('other'),env,ctx,send)).status,404);
 assert.equal((await reportFrontendError(request('js',{origin:'https://evil.test'}),env,ctx,send)).status,403);
 assert.equal((await reportFrontendError(request('js',{'sec-fetch-site':'cross-site'}),env,ctx,send)).status,403);
 assert.equal((await reportFrontendError(request(),{...env,PUBLIC_CATALOG_LIMIT:{limit:async()=>({success:false})}},ctx,send)).status,204);
 assert.equal(events.length,3);
});
test('browser telemetry is once per category, no error message, URL, body or credentials',async()=>{
 const {readFile}=await import('node:fs/promises');const {runInNewContext}=await import('node:vm');
 const code=await readFile(new URL('../frontend-monitor.js',import.meta.url),'utf8'),listeners={},calls=[],window={addEventListener:(n,f)=>listeners[n]=f};
 const origin='https://nexoraid-v4.nexoraid.workers.dev';
 const run=base=>runInNewContext(code,{window,location:{origin:base},navigator:{onLine:true},URL,fetch:async(...args)=>calls.push(args)});
 run('https://static.example');assert.deepEqual(Object.keys(listeners),[]);
 run(origin);listeners.error({target:window,message:'private',filename:'https://private.test'});listeners.error({target:window});listeners.unhandledrejection({reason:'secret'});listeners.error({target:{tagName:'SCRIPT',src:origin+'/app.js?private'}});listeners.error({target:{tagName:'SCRIPT',src:'https://other.test/x.js'}});
 assert.equal(calls.length,3);assert.deepEqual(calls.map(x=>x[0]),['/api/diagnostics/frontend-js','/api/diagnostics/frontend-promise','/api/diagnostics/frontend-script']);assert.ok(calls.every(x=>!Object.hasOwn(x[1],'body')&&x[1].credentials==='omit'&&x[1].referrerPolicy==='no-referrer'));
 assert.ok(!JSON.stringify(calls).includes('private'));assert.ok(!JSON.stringify(calls).includes('secret'));
});


test('failed webhook attempt releases deduplication reservation without removing rate limit',async()=>{
 let calls=0;const send=createReporter({clock:()=>100000,fetcher:async()=>({ok:++calls>1,status:calls===1?500:204})});
 const url='https://discord.com/api/webhooks/123456789012345678/fixture',data={source:'WEB',category:'api'};
 assert.equal(await send(url,data),false);assert.equal(await send(url,data),true);assert.equal(await send(url,data),false);assert.equal(calls,2);
});
test('maintenance suppresses only explicit write fences, not unrelated backend 503',()=>{
 const request=new Request('https://example.test/api/orders',{method:'POST'});
 assert.equal(classifyWebError(request,new Response(null,{status:503}),true).status,503);
 assert.equal(classifyWebError(request,new Response(null,{status:503,headers:{'x-nexo-maintenance-fence':'1'}}),true),null);
});

test('WEB-243: distinct allowlisted operations and methods do not suppress each other or expose IDs',async()=>{
 const sent=[],report=createReporter({clock:()=>100000,fetcher:async(_u,o)=>{sent.push(JSON.parse(o.body));return {ok:true,status:204};}});
 const id='11111111-1111-4111-8111-111111111111',response=new Response(null,{status:500});
 const event=(path,method='POST')=>classifyWebError(new Request('https://example.test'+path+'?secret=hidden',{method}),response);
 for(const e of [event('/api/orders/'+id+'/payment'),event('/api/orders/'+id+'/ticket'),event('/api/orders/'+id+'/ticket','GET')])assert.equal(await report(url,e),true);
 assert.equal(await report(url,event('/api/orders/'+id+'/ticket')),false);
 assert.equal(await report(url,{source:'WEB',operation:'private-raw-error',method:'private-method'}),true);
 assert.doesNotMatch(JSON.stringify(sent),/11111111|secret|hidden|private-raw-error|private-method/);
 const cb=new Request('https://example.test/api/auth/callback');
 for(const code of ['token_transport','identity_transport'])assert.equal(await report(url,classifyWebError(cb,new Response(null,{status:303,headers:{location:'/portal.html?login_error='+code}}))),true);
});

test('finance and attachment alerts identify distinct fixed operations without exposing order IDs',async()=>{
 const id='11111111-1111-4111-8111-111111111111',sent=[],send=createReporter({clock:()=>100000,fetcher:async(_u,o)=>{sent.push(JSON.parse(o.body));return {ok:true,status:204};}});
 const paths=[['/api/workspace/orders/'+id+'/refund','workspace_refund'],['/api/workspace/orders/'+id+'/receipt-refund','workspace_receipt_refund'],['/api/workspace/orders/'+id+'/reject-receipt','workspace_reject_receipt'],['/api/collaboration/orders/'+id+'/attachment/payment','attachment_payment'],['/api/collaboration/orders/'+id+'/attachment/work','attachment_work'],['/api/orders/'+id+'/handoff','order_handoff']];
 for(const [path,operation] of paths){const e=classifyWebError(new Request('https://example.test'+path+'?private=abc',{method:'POST'}),new Response(null,{status:503}));assert.equal(e.operation,operation);assert.equal(await send(url,e),true);}
 assert.doesNotMatch(JSON.stringify(sent),/11111111|private=abc/);
});

test('concurrent webhook 429 responses never shorten the longest retry window',async()=>{
 let now=100000,calls=0;const pending=[];
 const report=createReporter({clock:()=>now,fetcher:()=>{calls++;return new Promise(resolve=>pending.push(resolve));}});
 const first=report(url,{source:'WEB',category:'api'}),second=report(url,{source:'WEB',category:'checkout'});
 assert.equal(calls,2);
 now=101000;pending[0]({ok:false,status:429,headers:{get:()=> '120'}});assert.equal(await first,false);
 now=102000;pending[1]({ok:false,status:429,headers:{get:()=> '60'}});assert.equal(await second,false);
 now=220999;const blocked=report(url,{source:'WEB',category:'music'});
 if(calls>2)pending.at(-1)({ok:true,status:204});
 assert.equal(await blocked,false);assert.equal(calls,2);
 now=221000;const allowed=report(url,{source:'WEB',category:'music'});assert.equal(calls,3);
 pending.at(-1)({ok:true,status:204});assert.equal(await allowed,true);
});
