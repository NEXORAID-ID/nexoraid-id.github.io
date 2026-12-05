import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {workspace} from '../v4/workspace.mjs';

test('order timeline exposes refund amounts and payment references only to buyer and Owner',async()=>{
 const sql=new DatabaseSync(':memory:');
 const id='00000000-0000-4000-8000-000000000001';
 try{
  sql.exec(`CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,assigned_to TEXT,status TEXT);
 CREATE TABLE order_finance(order_id TEXT,amount INTEGER,state TEXT);
 CREATE TABLE audit_events(id INTEGER PRIMARY KEY,target_id TEXT,action TEXT,created_at INTEGER);
 CREATE TABLE payment_claims(order_id TEXT,amount INTEGER,reference TEXT,submitted_at INTEGER);
 CREATE TABLE order_reviews(order_id TEXT,rating INTEGER,note TEXT,created_at INTEGER);
 CREATE TABLE order_refunds(order_id TEXT,amount INTEGER,created_at INTEGER);
 CREATE TABLE completed_refunds(order_id TEXT,amount INTEGER,created_at INTEGER);
 CREATE TABLE order_receipts(id INTEGER PRIMARY KEY,order_id TEXT,amount INTEGER,reference TEXT,created_at INTEGER);
 CREATE TABLE receipt_refunds(id INTEGER PRIMARY KEY,order_id TEXT,kind TEXT,amount INTEGER,reference TEXT,created_at INTEGER);`);
  sql.prepare("INSERT INTO orders VALUES(?,'buyer','assigned','completed')").run(id);
  sql.prepare("INSERT INTO order_finance VALUES(?,100000,'paid')").run(id);
  sql.prepare("INSERT INTO audit_events(target_id,action,created_at) VALUES(?,'refund:record',1)").run(id);
  sql.prepare("INSERT INTO order_refunds VALUES(?,5000,2)").run(id);
  sql.prepare("INSERT INTO completed_refunds VALUES(?,2000,3)").run(id);
  sql.prepare("INSERT INTO payment_claims VALUES(?,100000,'PRIVATE-CLAIM',1)").run(id);
  sql.prepare("INSERT INTO order_receipts(order_id,amount,reference,created_at) VALUES(?,100000,'PRIVATE-RECEIPT',1)").run(id);
  const DB={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)||null},async all(){return {results:sql.prepare(q).all(...args)}}}}}}};
  const p='/api/workspace/orders/'+id+'/timeline';
  const call=(role,actor)=>workspace({p,m:'GET',url:new URL('https://fixture.invalid'+p),user:{role,id:actor},env:{DB}});
  for(const [role,actor] of [['owner','owner'],['customer','buyer'],['seller','buyer']]){
   const res=await call(role,actor);assert.equal(res.status,200);const data=await res.json();assert.equal(data.refund.amount,7000);assert.equal(data.receipt.reference,'PRIVATE-CLAIM');assert.equal(data.verified_receipts.length,1);
  }
  for(const [role,actor] of [['management','manager'],['worker','assigned']]){
   const res=await call(role,actor);assert.equal(res.status,200);const data=await res.json();assert.equal(data.refund,null);assert.equal(data.receipt,null);assert.deepEqual(data.verified_receipts,[]);assert.deepEqual(data.receipt_refunds,[]);assert.ok(data.events.some(e=>e.action==='refund:record'));assert.doesNotMatch(JSON.stringify(data),/PRIVATE-/);
  }
  for(const [role,actor] of [['customer','other'],['seller','other'],['worker','other']])assert.equal((await call(role,actor)).status,404);
 }finally{sql.close();}
});
