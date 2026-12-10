import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldClearPendingCheckout,validateCheckoutReceipt,sharedCheckoutAction,checkoutDraftMode,checkoutUnit} from '../v4/portal-core.mjs';
test('uncertain checkout key survives a retry that fails before sending or is rejected',()=>{
 const storage=Error('storage unavailable'),rejected=Object.assign(Error('Gabung server Discord'),{status:403,validError:true});
 for(const error of [storage,rejected])for(const sent of [false,true])assert.equal(shouldClearPendingCheckout({sent,retry:true,error}),false);
 assert.equal(shouldClearPendingCheckout({sent:false,retry:false,error:storage}),true);
 assert.equal(shouldClearPendingCheckout({sent:true,retry:false,error:rejected}),true);
 assert.equal(shouldClearPendingCheckout({sent:true,retry:false,error:storage}),false);
 assert.equal(shouldClearPendingCheckout({sent:true,retry:false,error:Object.assign(Error('ID permintaan sudah digunakan'),{status:409,validError:true})}),false);
});
test('only a complete matching receipt can clear an uncertain checkout',()=>{
 const items=[{service_id:'a',quantity:2},{service_id:'b',quantity:1}];
 const a={id:'00000000-0000-4000-8000-000000000001',...items[0]},b={id:'00000000-0000-4000-8000-000000000002',...items[1]},receipt={checkout_id:'00000000-0000-4000-8000-000000000003',orders:[b,a]};
 assert.equal(validateCheckoutReceipt(receipt,items),receipt);
 for(const invalid of [{},{checkout_id:'00000000-0000-4000-8000-000000000003',orders:[a]},{checkout_id:'00000000-0000-4000-8000-000000000003',orders:[a,a]},{checkout_id:'00000000-0000-4000-8000-000000000003',orders:[a,{...b,id:a.id}]},{checkout_id:'00000000-0000-4000-8000-000000000003',orders:[a,{...b,quantity:2}]},{orders:[a,b]}])assert.throws(()=>validateCheckoutReceipt(invalid,items),/belum dapat dipastikan/);
 assert.deepEqual(validateCheckoutReceipt({order:a},[items[0]],{single:true}),{order:a});
 assert.throws(()=>validateCheckoutReceipt({order:b},[items[0]],{single:true}),/belum dapat dipastikan/);
});

test('receipt validation rejects blank IDs, malformed quantities and duplicated expected lines',()=>{
 const a={id:'00000000-0000-4000-8000-000000000001',service_id:'a',quantity:1};
 for(const [receipt,items,options] of [
  [{checkout_id:' ',orders:[a]},[{service_id:'a',quantity:1}],{}],
  [{checkout_id:'00000000-0000-4000-8000-000000000003',orders:[{...a,id:' '}]},[{service_id:'a',quantity:1}],{}],
  [{checkout_id:'00000000-0000-4000-8000-000000000003',orders:[a,{...a,id:'b'}]},[{service_id:'a',quantity:1},{service_id:'a',quantity:1}],{}],
  [{order:{...a,quantity:0}},[{service_id:'a',quantity:0}],{single:true}],
  [{checkout_id:'00000000-0000-4000-8000-000000000003',orders:[]},[],{}],
 ])assert.throws(()=>validateCheckoutReceipt(receipt,items,options),/belum dapat dipastikan/);
});

const cart=[{service_id:'a',quantity:1}], other=[{service_id:'a',quantity:2}], empty={revision:null,items:[]}, live={revision:'rev-1',items:cart};
test('new empty account cart is saved first',()=>assert.equal(sharedCheckoutAction(cart,null,empty),'save'));
test('same cart from another device or reload reuses revision',()=>assert.equal(sharedCheckoutAction(cart,null,live),'reuse'));
test('edited synchronized cart saves against same revision',()=>assert.equal(sharedCheckoutAction(other,live,live),'save'));
test('stale known revision cannot create a new order after clear or edit',()=>{for(const next of [empty,{revision:'rev-2',items:[]},{revision:'rev-2',items:cart}])assert.throws(()=>sharedCheckoutAction(cart,live,next),/Muat ulang/);});
test('different unknown account cart requires explicit consent',()=>assert.equal(sharedCheckoutAction(other,null,live),'confirm'));

test('stored checkout mode preserves shared revision and original displayed price across reload',()=>{
 const key='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',prices=[{service_id:'a',unit_amount:10000}],snapshot={revision:key,items:cart};
 assert.deepEqual(checkoutDraftMode(key,'shared',cart,snapshot,prices),{cart_revision:key,expected_prices:prices});
 assert.deepEqual(checkoutDraftMode(key,'local',cart,null,prices),{expected_prices:prices});
 for(const [mode,state,p] of [[undefined,snapshot,prices],['shared',null,prices],['shared',{...snapshot,items:other},prices],['shared',snapshot,null],['local',null,[{service_id:'a',unit_amount:-1}]]])assert.deepEqual(checkoutDraftMode(key,mode,cart,state,p),{recovery_only:true});
});


test('single checkout uses the same scheduled and legacy price snapshot as cart',()=>{
 const s={base_unit_amount:10000,unit_amount:10000,policy:{promo:{start:100,end:200,min_quantity:2,percent:25}}};
 assert.equal(checkoutUnit(s,1,150),10000);assert.equal(checkoutUnit(s,2,150),7500);assert.equal(checkoutUnit(s,2,200),10000);
 assert.equal(checkoutUnit({...s,policy:{promo:{legacy:true,percent:10}}},1,150),9000);
 assert.equal(checkoutUnit({unit_amount:null},1,150),null);
 const key='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',items=[{service_id:'a',quantity:1}],prices=[{service_id:'a',unit_amount:10000}];
 assert.deepEqual(checkoutDraftMode(key,'local',items,null,prices),{expected_prices:prices});
 assert.deepEqual(checkoutDraftMode(key,'local',items,null,undefined),{recovery_only:true});
});
