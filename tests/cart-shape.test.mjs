import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalCartItems,matchesCartSnapshot} from '../v4/cart-shape.mjs';
const retired={service_id:'retired-sku-fixture',quantity:2},active={service_id:'optiwindows',quantity:1};
test('historical snapshots canonicalize without current catalogue lookup',()=>{
 assert.deepEqual(canonicalCartItems([retired,active]),[active,retired]);
 assert.deepEqual(canonicalCartItems([],{allowEmpty:true}),[]);
});
test('reject malformed cart identities and duplicate SKUs',()=>{
 for(const items of [null,[],[null],[{...retired,extra:true}],[{service_id:'x/../y',quantity:1}],[{...retired,quantity:0}],[{...retired,quantity:100}],[{...retired,quantity:1.5}],[retired,retired],Array(6).fill(active)])assert.equal(canonicalCartItems(items),null);
});
test('receipt identity checks every item and unique nonblank order ID',()=>{
 const signature=JSON.stringify([active,retired]);
 const rows=[{id:'order-b',...retired,estimate:2000},{id:'order-a',...active,estimate:1000}];
 assert.equal(matchesCartSnapshot(rows,signature),true);
 for(const bad of [[rows[0]],[rows[0],{...rows[1],id:'order-b'}],[rows[0],{...rows[1],id:' '}],[rows[0],{...rows[1],quantity:2}],[rows[0],{...rows[1],service_id:'wrong'}],[null,rows[1]]])assert.equal(matchesCartSnapshot(bad,signature),false);
});
