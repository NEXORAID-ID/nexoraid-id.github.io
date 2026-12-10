import test from 'node:test';import assert from 'node:assert/strict';
import {createNavigator,createPortalApi,VIEW_IDS} from '../v4/portal-core.mjs';
test('navigation only opens visible authorized views',async()=>{
 const elements=Object.fromEntries(Object.values(VIEW_IDS).map(id=>[id,{hidden:true}]));const buttons=[{dataset:{view:'orders'},hidden:false,setAttribute(){}},{dataset:{view:'business'},hidden:true,setAttribute(){}}];let called=0;
 const view=createNavigator({get:id=>elements[id],buttons:()=>buttons,allowed:()=>true,loaders:{business:()=>called++}});
 assert.equal(await view('business'),false);assert.equal(called,0);assert.equal(await view('orders'),true);assert.equal(elements.orderLayout.hidden,false);assert.equal(elements.businessView.hidden,true);
});
test('API expires active session on 401 and never replays offline writes',async()=>{
 let expired=false,online=true,calls=0;const api=createPortalApi({isExpired:()=>expired,expiredError:()=>Error('expired'),hasUser:()=>true,expireSession:()=>{expired=true},isOnline:()=>online,fetcher:async()=>{calls++;return new Response('{}',{status:401})}});
 online=false;await assert.rejects(api('orders',{}),/koneksi/);assert.equal(calls,0);online=true;await assert.rejects(api('me'),/expired/);assert.equal(expired,true);await assert.rejects(api('orders',{}),/expired/);assert.equal(calls,1);
});

import {latestRequest} from '../v4/portal-core.mjs';
test('latest request rejects both prior responses in an A-B-A sequence',()=>{const begin=latestRequest(),first=begin(),second=begin(),third=begin();assert.equal(first(),false);assert.equal(second(),false);assert.equal(third(),true);});

import {accessChanged} from '../v4/portal-core.mjs';
test('active dashboard detects revoked roles, new roles, identity changes and historical earnings entitlement changes',()=>{
 const before={id:'fixture',role:'worker',finance_access:true};
 assert.equal(accessChanged(before,{...before,display_name:'Changed'}),false);
 for(const role of ['owner','management','seller','customer'])assert.equal(accessChanged(before,{...before,role}),true);
 assert.equal(accessChanged(before,{...before,id:'other'}),true);
 assert.equal(accessChanged(before,{...before,finance_access:false}),true);
 assert.equal(accessChanged(before,null),true);
 assert.equal(accessChanged(before,{...before,seller_history_access:true}),true);
 assert.equal(accessChanged({id:'a',role:'customer'},{id:'a',role:'customer',finance_access:false}),false);
});

import {orderWhatsAppUrl} from '../v4/portal-core.mjs';
import {assignedWhatsAppContact} from '../v4/ticket-links.mjs';
test('WhatsApp fallback is fixed to official support or validated assigned worker, no automatic send',()=>{
 const id='00000000-0000-4000-8000-000000000001';const u=new URL(orderWhatsAppUrl(id));assert.equal(u.host,'wa.me');assert.equal(u.pathname,'/6281374347075');assert.ok(u.searchParams.get('text').includes(id));assert.equal(new URL(orderWhatsAppUrl(id,'6281234567890')).pathname,'/6281234567890');assert.equal(new URL(orderWhatsAppUrl(id,'https://evil.invalid')).pathname,'/6281374347075');assert.equal(orderWhatsAppUrl('../bad'),null);
});
test('only paid active assigned customer may receive opted-in worker WhatsApp, with fresh authorization',async()=>{
 const order={id:'order',customer_id:'customer',assigned_to:'444444444444444444',status:'processing'},configured=JSON.stringify({[order.assigned_to]:'6281234567890'});let calls=0,ok=true;
 const db={prepare(){calls++;return{bind(...args){assert.deepEqual(args,[order.id,order.customer_id,order.assigned_to]);return{async first(){return ok?{ok:1}:null}}}}}};
 let verified=true;const x={db,order,user:{id:'customer'},bot:false,configured,verifyWorker:async id=>id===order.assigned_to&&verified};assert.equal(await assignedWhatsAppContact(x),'6281234567890');assert.equal(calls,1);for(const v of [{bot:true},{user:{id:'other'}},{order:{...order,status:'completed'}},{configured:'bad'},{configured:'{}'}])assert.equal(await assignedWhatsAppContact({...x,...v}),null);assert.equal(calls,1);verified=false;assert.equal(await assignedWhatsAppContact(x),null);assert.equal(calls,1);verified=true;ok=false;assert.equal(await assignedWhatsAppContact(x),null);assert.equal(calls,2);assert.equal(await assignedWhatsAppContact({...x,verifyWorker:undefined}),null);assert.equal(calls,2);
});

test('confirmed daily quota pauses background refresh only and does not replay or block explicit requests',async()=>{
 let now=1000,calls=0;const api=createPortalApi({isExpired:()=>false,expiredError:()=>Error('expired'),hasUser:()=>true,expireSession:()=>{},isOnline:()=>true,clock:()=>now,fetcher:async()=>{calls++;return calls===1?Response.json({error:'quota',code:'D1_DAILY_QUOTA_EXHAUSTED'},{status:503,headers:{'retry-after':'60'}}):Response.json({ok:true});}});
 assert.equal(api.backgroundAllowed(),true);await assert.rejects(api('orders'),e=>e.status===503);assert.equal(api.backgroundAllowed(),false);assert.equal(calls,1);
 assert.deepEqual(await api('orders'),{ok:true});assert.equal(api.backgroundAllowed(),false);assert.equal(calls,2);now+=60001;assert.equal(api.backgroundAllowed(),true);
});
test('unrelated 503 does not trigger the daily quota pause',async()=>{const api=createPortalApi({isExpired:()=>false,expiredError:()=>Error('expired'),hasUser:()=>true,expireSession:()=>{},isOnline:()=>true,fetcher:async()=>Response.json({error:'temporary'},{status:503})});await assert.rejects(api('orders'),e=>e.status===503);assert.equal(api.backgroundAllowed(),true);});
