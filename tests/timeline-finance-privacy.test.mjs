import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {workspace} from '../v4/workspace.mjs';
import {eventLabel} from '../v4/portal-history.mjs';

test('WEB-149/150/151: order timeline includes canonical lifecycle events without exposing finance references to unauthorized roles',async()=>{
 const sql=new DatabaseSync(':memory:');
 const id='00000000-0000-4000-8000-000000000001';
 try{
  sql.exec(`CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,assigned_to TEXT,status TEXT);
 CREATE TABLE order_finance(order_id TEXT,amount INTEGER,state TEXT);
 CREATE TABLE audit_events(id INTEGER PRIMARY KEY,target_id TEXT,action TEXT,created_at INTEGER);
 CREATE TABLE payment_claims(order_id TEXT,amount INTEGER,reference TEXT,submitted_at INTEGER);
 CREATE TABLE rejected_payment_claims(id TEXT,order_id TEXT,reason TEXT,created_at INTEGER);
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
  sql.prepare("INSERT INTO rejected_payment_claims VALUES('reject',?,'PRIVATE-REJECT-REASON',2)").run(id);
  const insertEvent=sql.prepare("INSERT INTO audit_events(target_id,action,created_at) VALUES(?,'order:create',1)");for(let i=0;i<103;i++)insertEvent.run(id);
  const lifecycleEvents=["invoice:quote_owner_confirmed","order:done:discord:111111111111111111","order:completed_by_ticket_delete:fixture-closure"];
  for(const action of lifecycleEvents)sql.prepare('INSERT INTO audit_events(target_id,action,created_at) VALUES(?,?,?)').run(id,action,2);
  sql.prepare("UPDATE payment_claims SET reference=? WHERE order_id=?").run('proof:'+'a'.repeat(64),id);
  sql.prepare("INSERT INTO audit_events(target_id,action,created_at) VALUES('foreign',?,1)").run('payment:proof_consumed:proof:'+'a'.repeat(64));
  const DB={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)||null},async all(){return {results:sql.prepare(q).all(...args)}}}}}}};
  const p='/api/workspace/orders/'+id+'/timeline';
  const call=(role,actor,query='')=>workspace({p,m:'GET',url:new URL('https://fixture.invalid'+p+query),user:{role,id:actor},env:{DB}});
  for(const [role,actor] of [['owner','owner'],['customer','buyer'],['seller','buyer']]){
   const res=await call(role,actor);assert.equal(res.status,200);const data=await res.json();assert.equal(data.refund.amount,7000);assert.equal(data.receipt.reference,'proof:'+'a'.repeat(64));assert.equal(data.verified_receipts.length,1);assert.equal(data.rejected_receipts[0].reason,'PRIVATE-REJECT-REASON');assert.equal(data.proof_reused,role==='owner'?true:undefined);assert.equal(data.events.length,100);const older=await(await call(role,actor,'?events_before='+data.events_next)).json();assert.equal(older.events.length,7);assert.equal(older.events_next,null);assert.equal(new Set([...data.events,...older.events].map(e=>e.id)).size,107);for(const action of lifecycleEvents)assert.ok(data.events.some(e=>e.action===action)||older.events.some(e=>e.action===action),action);assert.deepEqual(lifecycleEvents.map(action=>eventLabel(action,{})),['Tagihan dikonfirmasi Owner','Pesanan selesai','Pesanan selesai']);
  }
  for(const [role,actor] of [['management','manager'],['worker','assigned']]){
   const res=await call(role,actor);assert.equal(res.status,200);const data=await res.json();assert.equal(data.refund,null);assert.equal(data.receipt,null);assert.deepEqual(data.verified_receipts,[]);assert.deepEqual(data.receipt_refunds,[]);assert.deepEqual(data.rejected_receipts,[]);assert.equal(data.proof_reused,undefined);const older=await(await call(role,actor,'?events_before='+data.events_next)).json();assert.ok(older.events.some(e=>e.action==='refund:record'));assert.doesNotMatch(JSON.stringify(data),/PRIVATE-/);
  }
  for(const [role,actor] of [['customer','other'],['seller','other'],['worker','other']])assert.equal((await call(role,actor)).status,404);
  assert.equal((await call('customer','buyer','?events_before=invalid')).status,400);
 }finally{sql.close();}
});
