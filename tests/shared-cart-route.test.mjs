import test from 'node:test';import assert from 'node:assert/strict';import {customer} from '../v4/customer.mjs';
test('shared cart candidate cannot expose a production route even when flag is true',async()=>{const r=await customer({p:'/api/customer/cart',m:'GET',user:{id:'a'},env:{PUBLIC_ORIGIN:'https://nexoraid-v4.nexoraid.workers.dev',SHARED_CART_CANDIDATE:'true',DB:{prepare(){throw Error('unexpected db access')}}}});assert.equal(r.status,503);});

import {sharedCartEnabled} from '../v4/shared-cart-policy.mjs';
test('production shared cart requires explicit flag and exact origin; staging preview stays separate',async()=>{
 const origin='https://nexoraid-v4.nexoraid.workers.dev';
 assert.equal(sharedCartEnabled({PUBLIC_ORIGIN:origin,SHARED_CART_ENABLED:'true'}),true);
 for(const e of [{PUBLIC_ORIGIN:origin},{PUBLIC_ORIGIN:origin,SHARED_CART_ENABLED:'false'},{PUBLIC_ORIGIN:origin,SHARED_CART_CANDIDATE:'true'},{PUBLIC_ORIGIN:'https://other.invalid',SHARED_CART_ENABLED:'true'}])assert.equal(sharedCartEnabled(e),false);
 assert.equal(sharedCartEnabled({PUBLIC_ORIGIN:'https://staging.invalid',SHARED_CART_CANDIDATE:'true'}),true);
 const res=await customer({p:'/api/customer/cart',m:'GET',user:{id:'fixture'},env:{PUBLIC_ORIGIN:origin,SHARED_CART_ENABLED:'true',DB:{prepare(){return {bind(id){assert.equal(id,'fixture');return {first:async()=>null};}};}}}});
 assert.equal(res.status,200);assert.deepEqual(await res.json(),{revision:null,items:[],updated_at:null});
});
