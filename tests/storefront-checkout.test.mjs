import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStorefrontCart,sameStorefrontCart,confirmedBasketRemoval} from '../v4/portal-core.mjs';
test('storefront cart retains exact public IDs and quantities',()=>{const rows=[{service_id:'gta-online',quantity:2},{service_id:'rental_1',quantity:99}];assert.deepEqual(parseStorefrontCart(JSON.stringify(rows)),rows);});
test('storefront cart rejects untrusted fields, duplicate IDs and out-of-range quantities',()=>{for(const rows of [[],Array.from({length:6},(_,i)=>({service_id:'x'+i,quantity:1})),[{service_id:'x',quantity:0}],[{service_id:'x',quantity:100}],[{service_id:'x',quantity:1.5}],[{service_id:'x',quantity:1,price:1}],[{service_id:'x',quantity:1},{service_id:'x',quantity:2}],[{service_id:'<script>',quantity:1}]])assert.equal(parseStorefrontCart(JSON.stringify(rows)),null);assert.equal(parseStorefrontCart('invalid'),null);});

test('same cart is recognized without replacing or doubling quantities',()=>{const a=[{service_id:'a',quantity:2},{service_id:'b',quantity:1}];assert.equal(sameStorefrontCart(a,[...a].reverse()),true);assert.equal(sameStorefrontCart(a,[{service_id:'a',quantity:3},{service_id:'b',quantity:1}]),false);assert.equal(sameStorefrontCart(a,[a[0]]),false);});

test('only confirmed unchanged source basket is eligible for clearing',()=>{const submitted=[{service_id:'a',quantity:2}];assert.deepEqual(confirmedBasketRemoval('[{"id":"a","quantity":2}]',submitted,true),[]);for(const raw of ['[{"id":"a","quantity":3}]','[{"id":"b","quantity":2}]','[{"id":"a","quantity":2},{"id":"a","quantity":2}]','invalid'])assert.equal(confirmedBasketRemoval(raw,submitted,true),null);assert.equal(confirmedBasketRemoval('[{"id":"a","quantity":2}]',submitted,false),null);});

test('selected checkout removes only matching purchased items and preserves unselected or changed cart',()=>{const rows=[{id:'a',quantity:2},{id:'b',quantity:1},{id:'c',quantity:4}];assert.deepEqual(confirmedBasketRemoval(JSON.stringify(rows),[{service_id:'a',quantity:2},{service_id:'c',quantity:4}],true),[{id:'b',quantity:1}]);assert.equal(confirmedBasketRemoval(JSON.stringify(rows),[{service_id:'a',quantity:3}],true),null);});

test('handoff origin requires a single exact basket parameter and partial writes clear both keys',async()=>{
 const {basketHandoffSource,clearCartHandoff,storeCartHandoff}=await import('../v4/portal-core.mjs'),k='cart',rows=[{service_id:'a',quantity:1}],m=new Map();
 const storage={setItem:(key,value)=>m.set(key,value),removeItem:key=>m.delete(key)};
 for(const q of ['','from=direct','from=basket&from=direct','from=basket&from=basket'])assert.equal(basketHandoffSource(new URLSearchParams(q)),false);
 assert.equal(storeCartHandoff(storage,k,rows,new URLSearchParams('from=basket')),true);assert.equal(m.get(k+':source'),'basket');
 const attempted=[];assert.equal(clearCartHandoff({removeItem:key=>{attempted.push(key);if(key===k)throw Error('blocked');m.delete(key);}},k),false);
 assert.deepEqual(attempted,[k,k+':source']);assert.equal(m.has(k+':source'),false);
 assert.equal(storeCartHandoff({...storage,setItem:(key,value)=>{if(key.endsWith(':source'))throw Error('quota');m.set(key,value);}},k,rows,new URLSearchParams('from=basket')),false);assert.equal(m.size,0);
 assert.equal(storeCartHandoff(undefined,k,rows,new URLSearchParams()),false);
});
