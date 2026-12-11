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
