import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {schema30Fixture} from '../v4/candidates/low-invoice-d1-rehearsal.mjs';
const migration=name=>readFileSync(new URL('../v4/migrations/'+name,import.meta.url),'utf8');
function finish(db,id,amount,kind='other'){
 const service=kind==='joki'?'gta-level':'optiwindows';
 db.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES(?,'customer',?,1,'Fixture',?,'requested',1,1)").run(id,service,amount);
 db.prepare("INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES(?,?,?,'owner',1)").run(id,amount,kind);
 db.prepare("UPDATE orders SET assigned_to='worker',status='claimed' WHERE id=?").run(id);
 db.prepare("INSERT INTO order_receipts VALUES(?,?,?,?,'owner',2)").run('receipt-'+id,id,amount,'fixture-payment-'+id);
 db.prepare("INSERT INTO order_work VALUES(?,'worker','Synthetic completion evidence',3)").run(id);
 db.prepare("UPDATE orders SET status='completed',updated_at=4 WHERE id=?").run(id);
 return db.prepare('SELECT gross,worker_share,owner_share FROM order_settlements WHERE order_id=?').get(id);
}
test('schema 32 abolishes capped non-joki fulfillment for cheap and expensive orders, preserves history and normal joki split',()=>{
 const db=schema30Fixture();try{
 db.exec(migration('0031_low_non_joki_invoice.sql'));
 db.exec("INSERT INTO users(id,display_name,role,created_at) VALUES('owner','Owner','customer',1),('customer','Customer','customer',1),('worker','Worker','worker',1)");
 const historical=finish(db,'old',100000);
 assert.equal(historical.worker_share,10000);
 db.exec(migration('0032_remove_non_joki_fulfillment_fee.sql'));
 assert.equal(db.prepare('SELECT version FROM non_joki_no_fee_v32').get().version,32);
 for(const amount of [1,500,9000,10000,500000]){
  const x=finish(db,'new-'+amount,amount);
  assert.equal(x.gross,amount);assert.equal(x.worker_share,0);assert.equal(x.owner_share,amount);
 }
 const j=finish(db,'joki',100000,'joki');
 assert.equal(j.worker_share,60000);assert.equal(j.owner_share,40000);
 assert.deepEqual(db.prepare("SELECT gross,worker_share,owner_share FROM order_settlements WHERE order_id='old'").get(),historical);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}
});

test('schema 34 worker refund invalidates pending and approved payout; preserves historical gross and records recovery exposure',()=>{
 const db=schema30Fixture();try{
 for(const n of ['0031_low_non_joki_invoice.sql','0032_remove_non_joki_fulfillment_fee.sql','0033_pause_investor.sql','0034_refund_commission_cancellation.sql'])db.exec(migration(n));
 db.exec("INSERT INTO users(id,display_name,role,created_at) VALUES('owner','Owner','customer',1),('customer','Customer','customer',1),('worker','Worker','worker',1)");
 const original=finish(db,'joki-refund',100000,'joki');
 assert.equal(original.worker_share,60000);
 db.exec("INSERT INTO payout_requests(id,worker_id,amount,created_at) VALUES('pending','worker',60000,5);INSERT INTO payout_approvals VALUES('pending','owner',6,'fixture-approval')");
 db.exec("INSERT INTO completed_refunds VALUES('refund','joki-refund',1,'fixture-refund','partial refund','owner',7)");
 assert.equal(db.prepare("SELECT earned FROM worker_commission_balance_v34 WHERE worker_id='worker'").get().earned,0);
 assert.throws(()=>db.exec("UPDATE payout_requests SET state='paid',reviewed_at=8,reviewed_by='owner',reference='fixture-payout' WHERE id='pending'"),/refund_commission_balance/);
 assert.throws(()=>db.exec("INSERT INTO payout_requests(id,worker_id,amount,created_at) VALUES('new','worker',1,8)"),/insufficient_balance/);
 assert.deepEqual(db.prepare("SELECT gross,worker_share,owner_share FROM order_settlements WHERE order_id='joki-refund'").get(),original);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM commission_eligible_settlements').get().n,0);
 assert.equal(db.prepare('SELECT owner_share FROM refund_commission_reversals').get().owner_share,40000);
 }finally{db.close();}
});
