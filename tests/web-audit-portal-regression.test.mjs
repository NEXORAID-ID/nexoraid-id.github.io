import test from 'node:test';
import assert from 'node:assert/strict';
import {accessChanged,sameStorefrontCart,validateCheckoutReceipt,customerOrderStep,customerInvoiceStatus,createPortalApi} from '../v4/portal-core.mjs';
import {csvCell} from '../catalog.js';
const id='00000000-0000-4000-8000-000000000001', group='00000000-0000-4000-8000-000000000003';
const row={id,service_id:'a',quantity:1}, items=[{service_id:'a',quantity:1}];
test('WEB-006/007: Seller capability changes invalidate effective access',()=>{
 const before={id,role:'management'};
 for(const field of ['seller_access','seller_program_enabled','seller_attribution_enabled','seller_commission_review_enabled','seller_ledger_enabled','seller_transfer_simulation_enabled','seller_manual_payout_enabled']){assert.equal(accessChanged(before,{...before,[field]:true}),true);assert.equal(accessChanged({...before,[field]:true},before),true);assert.equal(accessChanged(before,{...before,[field]:false}),false);}
});
test('WEB-008: failed role check retries once after 15 seconds and revocation expires the session',async()=>{
 const {readFile}=await import('node:fs/promises'),{runInNewContext}=await import('node:vm');
 const source=await readFile(new URL('../v4/portal.mjs',import.meta.url),'utf8');
 const start=source.indexOf('const roleMsg='),end=source.indexOf('let presenceBusy=',start);
 assert.ok(start>=0&&end>start);
 const statusNode={textContent:'Terhubung.'},calls=[],timers=[];
 const context={user:{id:'buyer',role:'customer'},sessionInvalid:false,document:{hidden:false},navigator:{onLine:true},$:()=>statusNode,Date,location:{reload:()=>calls.push('reload')},expireSession:()=>calls.push('expired'),accessChanged:(a,b)=>a.role!==b.role,status:s=>{statusNode.textContent=s;calls.push(s)},api:async()=>{calls.push('me');if(calls.filter(x=>x==='me').length===1)throw Error('temporary');return {user:{id:'buyer',role:'worker'}}},setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length},clearTimeout:()=>{}};
 context.api.backgroundAllowed=()=>true;
 const refresh=runInNewContext(source.slice(start,end)+'\nrefreshRole;',context);
 await refresh();assert.equal(statusNode.textContent,'Akses belum dapat diperbarui.');assert.deepEqual(timers.map(x=>x.ms),[15000]);
 await timers[0].fn();assert.deepEqual(calls.slice(-3),['me','expired','reload']);assert.equal(timers.length,1);
});
test('WEB-296/297: malformed checkout identifiers and duplicate cart lines cannot clear drafts',()=>{
 const receipt={checkout_id:group,orders:[row]};
 assert.equal(validateCheckoutReceipt(receipt,items),receipt);
 assert.throws(()=>validateCheckoutReceipt({...receipt,checkout_id:'invalid'},items));
 assert.throws(()=>validateCheckoutReceipt({...receipt,orders:[{...row,id:'bad'}]},items));
 assert.throws(()=>validateCheckoutReceipt({order:{...row,id:'bad'}},items,{single:true}));
 const a={service_id:'a',quantity:1}, b={service_id:'b',quantity:1};
 assert.equal(sameStorefrontCart([a,a],[a,b]),false);
 assert.equal(sameStorefrontCart([a,b],[a,a]),false);
 assert.equal(sameStorefrontCart([a,b],[b,a]),true);
 assert.equal(sameStorefrontCart([a],[{...a,quantity:2}]),false);
});
test('WEB-253/254: partial cancellation is reflected in receipt and customer status',()=>{
 const order={status:'cancelled',partial_refunded_amount:500,payment_state:'quoted'};
 assert.match(customerOrderStep(order).hint,/Pengembalian dana/);
 assert.equal(customerInvoiceStatus(order),'Pengembalian dana tercatat');
 assert.equal(customerInvoiceStatus({...order,partial_refunded_amount:0}),'Pesanan dibatalkan');
});
test('WEB-241: 429 pauses background refresh but does not retry writes',async()=>{
 let now=1000,calls=0;
 const api=createPortalApi({isExpired:()=>false,expiredError:()=>Error('expired'),hasUser:()=>true,expireSession:()=>{},isOnline:()=>true,clock:()=>now,fetcher:async()=>{calls++;return Response.json({error:'rate limit'},{status:429,headers:{'retry-after':'15'}});}});
 await assert.rejects(api('orders'),e=>e.status===429);
 assert.equal(api.backgroundAllowed(),false);assert.equal(calls,1);
 now+=15001;assert.equal(api.backgroundAllowed(),true);
});
test('WEB-298: format controls before spreadsheet formulas are neutralized',()=>{
 for(const c of ['\u200b','\u200e','\u2060','\ufeff'])for(const op of ['=','+','-','@'])assert.ok(csvCell(c+op+'1').startsWith('"\''));
});

test('detail action completion cannot reopen a closed or switched order, including A-B-A',async()=>{
 const {detailActionCurrent}=await import('../v4/portal-core.mjs');
 assert.equal(detailActionCurrent(id,3,id,3,true,false),true);
 for(const args of [[id,3,id,4,true,false],[id,3,group,3,true,false],[id,3,id,3,false,false],[id,3,id,3,true,true],[id,3,null,4,false,false]])assert.equal(detailActionCurrent(...args),false);
});

test('WEB-045: coalesced notification request retains its original freshness stamp',async()=>{
 const {readFile}=await import('node:fs/promises'),{runInNewContext}=await import('node:vm');
 const source=await readFile(new URL('../v4/portal.mjs',import.meta.url),'utf8');
 const start=source.indexOf('let notificationBusy,'),end=source.indexOf('async function accountView(',start);
 assert.ok(start>=0&&end>start);
 const nodes={notificationBody:{children:[{}]},notificationsView:{hidden:true},notificationCount:{textContent:''}},pending=[];
 const context={sessionInvalid:false,$:id=>nodes[id],api:path=>new Promise((resolve,reject)=>pending.push({path,resolve,reject}))};
 const read=runInNewContext(source.slice(start,end)+'\nnotifications;',context);
 const old=read(false),fresh=read(true);assert.equal(pending.length,2);
 pending[1].resolve({unread:9});await fresh;assert.equal(nodes.notificationCount.textContent,'9');
 const joined=read(false);assert.equal(pending.length,2);
 pending[0].resolve({unread:3});await Promise.all([old,joined]);assert.equal(nodes.notificationCount.textContent,'9');
 const next=read(false);assert.equal(pending.length,3);pending[2].resolve({unread:10});await next;assert.equal(nodes.notificationCount.textContent,'10');
 // The inverse race (older full-page request joined after a newer badge read).
 const olderFull=read(true),newerBadge=read(false);pending[4].resolve({unread:11});await newerBadge;
 const joinedFull=read(true);assert.equal(pending.length,5);
 pending[3].resolve({unread:2});await Promise.all([olderFull,joinedFull]);assert.equal(nodes.notificationCount.textContent,'11');
 const expired=read(false);context.sessionInvalid=true;pending[5].resolve({unread:99});await expired;assert.equal(nodes.notificationCount.textContent,'11');
});
test('order fingerprint detects deadline, priority, archive and refund eligibility changes',async()=>{
 const {readFile}=await import('node:fs/promises'),{runInNewContext}=await import('node:vm');
 const source=await readFile(new URL('../v4/portal.mjs',import.meta.url),'utf8'),fn=source.match(/function customerOrderFingerprint\(o\)\{[^}]+\}/)?.[0];assert.ok(fn);
 const fingerprint=runInNewContext(fn+'\ncustomerOrderFingerprint;');
 const base={status:'requested',payment_state:'paid'};
 for(const patch of [{due_at:123},{priority:'urgent'},{archived:1},{full_refund_ready:1}])assert.notEqual(fingerprint(base),fingerprint({...base,...patch}));
});

test('confirmed single checkout retains receipt despite failing list/detail refresh',async()=>{
 const {readFile}=await import('node:fs/promises'),{runInNewContext}=await import('node:vm');
 const source=await readFile(new URL('../v4/portal.mjs',import.meta.url),'utf8'),start=source.indexOf("$('request').onsubmit=async e=>{"),end=source.indexOf("$('team').onsubmit=",start);
 assert.ok(start>=0&&end>start);
 const submit={disabled:false},form={querySelector:()=>submit,reportValidity:()=>true,setAttribute(){},removeAttribute(){}},calls=[],payload={service_id:'optiwindows',quantity:1},receipt={order:{id, ...payload,direct_checkout:1},checkout_pricing:{service_fee:500}};
 const context={requestKey:null,checkoutBusy:false,cartKey:null,$:k=>({request:form,service:{value:payload.service_id},quantity:{value:'1'}})[k],catalogById:new Map([[payload.service_id,{id:payload.service_id,name:'Fixture'}]]),rentalBlocked:()=>false,checkoutUnit:()=>150000,confirm:()=>true,money:String,crypto:{randomUUID:()=>group},saveCheckoutDraft:()=>calls.push('draft'),persistDraft:()=>calls.push('persist'),updateCustomerRequestPane:()=>{},checkoutDraftMode:()=>({}),api:async(path,data)=>{assert.equal(path,'orders');assert.equal(data.request_id,group);calls.push('post');return receipt;},validateCheckoutReceipt,checkoutReceipt:r=>{assert.equal(r.orders[0].id,id);assert.equal(r.checkout_pricing.service_fee,500);calls.push('receipt');},detail:async()=>{calls.push('detail');throw Error('offline');},load:async()=>{calls.push('load');throw Error('offline');},status:m=>calls.push(m),checkoutPricingPreview:()=>'',shouldClearPendingCheckout:()=>{throw Error('committed checkout entered rejection path');},pendingMessage:'pending'};
 runInNewContext(source.slice(start,end),context);await form.onsubmit({preventDefault(){}});
 assert.equal(context.requestKey,null);assert.equal(context.checkoutBusy,false);assert.equal(submit.disabled,false);
 assert.equal(calls.filter(x=>x==='post').length,1);assert.ok(calls.indexOf('receipt')<calls.indexOf('load'));assert.ok(calls.includes('Pesanan tercatat; daftar belum tersedia.'));
});
test('concurrent previous-message reads append the same cursor once',async()=>{
 const {loadOlderMessages}=await import('../v4/portal-history.mjs');
 const old=Object.getOwnPropertyDescriptor(globalThis,'document'),data={messages_next:100},pending=[],rows=[];
 try{
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createDocumentFragment:()=>({items:[],append(x){this.items.push(x);}})}});
  const args={panel:{isConnected:true,querySelectorAll:()=>[]},messages:{prepend:f=>rows.push(...f.items)},data,path:'fixture/',api:()=>new Promise(r=>pending.push(r)),an:()=>({append(){}}),pn:String,smn:String,wib:String,user:{id:'buyer'},buyerView:true};
  const a=loadOlderMessages(args),b=loadOlderMessages(args);
  const page={messages:[{id:50,actor_id:'buyer',visibility:'shared',message:'Fixture',created_at:1}],messages_next:50};
  pending[0](page);await a;pending[1](page);await b;
  assert.equal(rows.length,1);assert.equal(data.messages_next,50);
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;}
});

test('history pagination rejects repeated, future and malformed cursors before rendering',async()=>{const {validOlderPage}=await import('../v4/portal-history.mjs');assert.equal(validOlderPage([{}],50,100),true);assert.equal(validOlderPage([],null,100),true);for(const next of [100,101,-1,0,'50',NaN])assert.equal(validOlderPage([{}],next,100),false);assert.equal(validOlderPage([],50,100),false);assert.equal(validOlderPage(null,50,100),false);});
