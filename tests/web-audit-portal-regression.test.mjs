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
