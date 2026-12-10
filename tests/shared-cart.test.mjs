import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';import {normalizeCart} from '../v4/customer.mjs';import {sharedCart} from '../v4/shared-cart.mjs';import {randomUUID} from 'node:crypto';
function fixture(){const sql=new DatabaseSync(':memory:');sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY);INSERT INTO users VALUES('a'),('b');CREATE TABLE checkout_groups(customer_id TEXT,request_id TEXT,signature TEXT);");sql.exec(readFileSync(new URL('../v4/candidates/customer-cart-drafts.sql',import.meta.url),'utf8'));const db={prepare(s){return {bind(...args){return {first:async()=>sql.prepare(s).get(...args),run:async()=>({meta:{changes:Number(sql.prepare(s).run(...args).changes)}})}}}}};const call=(id,m='GET',body)=>sharedCart({db,user:{id},m,readBody:async()=>body,normalize:normalizeCart,token:randomUUID});return {sql,call};}
const items=[{service_id:'optiwindows',quantity:1}];
test('shared draft isolation, revision conflict, identical save preserves idempotency key',async()=>{const {sql,call}=fixture();assert.equal((await (await call('a')).json()).revision,null);const saved=await (await call('a','POST',{action:'save',revision:null,items})).json();assert.deepEqual(saved.items,items);assert.equal((await (await call('b')).json()).revision,null);assert.equal((await call('a','POST',{action:'save',revision:null,items})).status,409);assert.equal((await (await call('a','POST',{action:'save',revision:saved.revision,items})).json()).revision,saved.revision);assert.equal((await call('a','POST',{action:'save',revision:saved.revision,items:[{service_id:'unknown',quantity:1}]})).status,400);sql.close();});
test('clear only after exact same account and checkout snapshot confirmed; stale version cannot resurrect',async()=>{const {sql,call}=fixture();const saved=await (await call('a','POST',{action:'save',revision:null,items})).json();const clear={action:'clear-confirmed',revision:saved.revision};assert.equal((await call('a','POST',clear)).status,409);sql.prepare('INSERT INTO checkout_groups VALUES(?,?,?)').run('b',saved.revision,JSON.stringify(items));assert.equal((await call('a','POST',clear)).status,409);sql.prepare('INSERT INTO checkout_groups VALUES(?,?,?)').run('a',saved.revision,JSON.stringify(items));const cleared=await (await call('a','POST',clear)).json();assert.deepEqual(cleared.items,[]);assert.notEqual(cleared.revision,saved.revision);assert.equal((await call('a','POST',{action:'save',revision:saved.revision,items})).status,409);sql.close();});

test('retired SKU draft remains readable and replaceable without accepting retired SKU in new saves',async()=>{
 const {sql,call}=fixture();
 try{
  const revision=randomUUID(),retired=[{service_id:'retired-service-fixture',quantity:1}];
  sql.prepare('INSERT INTO customer_cart_drafts(user_id,revision,items,updated_at) VALUES(?,?,?,?)').run('a',revision,JSON.stringify(retired),1);
  const old=await call('a');assert.equal(old.status,200);assert.deepEqual((await old.json()).items,retired);
  assert.equal((await call('b')).status,200);
  assert.equal((await call('a','POST',{action:'save',revision,items:retired})).status,400);
  assert.equal((await call('a','POST',{action:'clear-confirmed',revision})).status,409);
  const changed=await call('a','POST',{action:'save',revision,items});assert.equal(changed.status,200);
  const saved=await changed.json();assert.deepEqual(saved.items,items);assert.notEqual(saved.revision,revision);
  assert.equal((await call('a','POST',{action:'save',revision,items:[]})).status,409);
 }finally{sql.close();}
});
test('retired SKU draft can clear only after exact committed receipt',async()=>{
 const {sql,call}=fixture();
 try{
  const revision=randomUUID(),retired=[{service_id:'retired-service-fixture',quantity:1}];
  sql.prepare('INSERT INTO customer_cart_drafts(user_id,revision,items,updated_at) VALUES(?,?,?,?)').run('a',revision,JSON.stringify(retired),1);
  sql.prepare('INSERT INTO checkout_groups VALUES(?,?,?)').run('a',revision,JSON.stringify(retired));
  const cleared=await call('a','POST',{action:'clear-confirmed',revision});assert.equal(cleared.status,200);assert.deepEqual((await cleared.json()).items,[]);
 }finally{sql.close();}
});

test('simultaneous device edits use a single winning revision; loser cannot overwrite',async()=>{
 const {sql,call}=fixture();
 try{
  const initial=await (await call('a','POST',{action:'save',revision:null,items})).json();
  const choices=[[{service_id:'optiwindows',quantity:2}],[{service_id:'optiwindows',quantity:3}]];
  const replies=await Promise.all(choices.map(items=>call('a','POST',{action:'save',revision:initial.revision,items})));
  assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
  const winner=await replies.find(r=>r.status===200).json();
  assert.notEqual(winner.revision,initial.revision);
  assert.deepEqual(await (await call('a')).json(),winner);
  assert.equal((await call('a','POST',{action:'save',revision:initial.revision,items})).status,409);
  assert.equal((await (await call('b')).json()).revision,null);
 }finally{sql.close();}
});

test('identical save detects a concurrent change before returning old revision',async()=>{const old=randomUUID(),fresh=randomUUID(),a={revision:old,items:JSON.stringify(items),updated_at:1},b={revision:fresh,items:JSON.stringify([{service_id:'optiwindows',quantity:2}]),updated_at:2};let reads=0;const db={prepare(){return{bind(){return{async first(){return ++reads===1?a:b;}}}}}};const r=await sharedCart({db,user:{id:'a'},m:'POST',readBody:async()=>({action:'save',revision:old,items}),normalize:normalizeCart});assert.equal(r.status,409);assert.equal(reads,2);});
