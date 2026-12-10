import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {schema30Fixture} from '../v4/candidates/low-invoice-d1-rehearsal.mjs';
import {mabarWorkerBonus,mabarQuantityExtra,mabarSettlement} from '../v4/candidates/mabar-worker-bonus.mjs';
import {quoteSellerSalesCommission} from '../v4/seller-commission-candidate.mjs';
const migration=n=>readFileSync(new URL('../v4/migrations/'+n,import.meta.url),'utf8');
test('all 11 Mabar package sizes and quantities 1-99 calculate full ten-run bonuses without double charge',()=>{
 for(const n of [1,5,10,20,30,40,50,80,100,120,150])for(let q=1;q<=99;q++){
  const id='gta-heist-mabar-'+n;
  assert.equal(mabarWorkerBonus(id,q),Math.floor(n*q/10)*5000);
  assert.equal(mabarQuantityExtra(id,q),Math.floor(n*q/10)*5000-Math.floor(n/10)*5000*q);
  for(const workerPercent of [40,60])for(const checkoutFee of [0,500]){
   const bonus=mabarWorkerBonus(id,q),base=n*q*2500,invoice=base+bonus+checkoutFee;
   const x=mabarSettlement({invoice,bonus,checkoutFee,workerPercent});
   assert.equal(x.worker_share,bonus+Math.round(base*workerPercent/100));
   assert.equal(x.owner_share,checkoutFee+base-Math.round(base*workerPercent/100));
  }
 }
 assert.equal(mabarWorkerBonus('gta-heist-login-100'),0);
 assert.equal(mabarQuantityExtra('gta-heist-mabar-5',2),5000);
 assert.equal(mabarSettlement({invoice:30501,checkoutFee:500,bonus:5000,workerPercent:60}).worker_share,20001);
 assert.equal(mabarSettlement({invoice:30502,checkoutFee:500,bonus:5000,workerPercent:40}).worker_share,15001);
 assert.equal(quoteSellerSalesCommission({kind:'non_joki',sellingPrice:100000}).commission,5000);
});
test('numbered SQLite migration assigns Mabar supplement only to worker, excludes checkout fee and leaves history intact',()=>{
 const db=schema30Fixture();try{
 for(const n of ['0031_low_non_joki_invoice.sql','0032_remove_non_joki_fulfillment_fee.sql','0033_pause_investor.sql','0034_refund_commission_cancellation.sql'])db.exec(migration(n));
 db.exec("INSERT INTO users(id,display_name,role,created_at) VALUES('owner','Owner','customer',1),('customer','Customer','customer',1),('worker','Worker','worker',1)");
 let time=100;
 function order(id,service,q,base,fee=true){
  time+=3601;
  db.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES(?,'customer',?,?,'Fixture',?,'requested',?,?)").run(id,service,q,base,time,time);
  if(fee){
   db.prepare('INSERT INTO checkout_groups VALUES(?,?,?,?,?,?)').run('g-'+id,'customer','key-'+id,'[]',1,time);
   db.prepare('INSERT INTO checkout_items VALUES(?,?)').run('g-'+id,id);
   db.prepare('INSERT INTO checkout_fee_charges VALUES(?,?,500,?,?)').run('g-'+id,id,'owner',time);
  }
 }
 function complete(id,amount,kind='joki'){
  db.prepare("INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES(?,?,?,'owner',?)").run(id,amount,kind,time);
  db.prepare("UPDATE orders SET assigned_to='worker',status='claimed' WHERE id=?").run(id);
  db.prepare("INSERT INTO order_receipts VALUES(?,?,?,?,'owner',?)").run('receipt-'+id,id,amount,'fixture-payment-'+id,time+1);
  db.prepare("INSERT INTO order_work VALUES(?,'worker','Synthetic completion evidence',?)").run(id,time+2);
  db.prepare("UPDATE orders SET status='completed',updated_at=? WHERE id=?").run(time+3,id);
  return {...db.prepare('SELECT gross,worker_share,owner_share FROM order_settlements WHERE order_id=?').get(id)};
 }
 order('old','gta-heist-mabar-10',1,30000);const historic=complete('old',30500);assert.deepEqual(historic,{gross:30500,worker_share:18000,owner_share:12500});
 order('old-active','gta-heist-mabar-10',1,30000);
 assert.equal(migration('0035_mabar_worker_bonus.sql'),readFileSync(new URL('../v4/candidates/mabar-worker-bonus.sql',import.meta.url),'utf8'));
 db.exec(migration('0035_mabar_worker_bonus.sql'));
 assert.equal(db.prepare('SELECT COUNT(*) n FROM order_mabar_bonuses').get().n,0);
 assert.deepEqual(complete('old-active',30500),historic);
 for(const [id,service,q,base,worker,owner] of [['m10','gta-heist-mabar-10',1,30000,20000,10500],['m20','gta-heist-mabar-20',1,60000,40000,20500],['m5x2','gta-heist-mabar-5',2,30000,20000,10500],['round','gta-heist-mabar-10',1,30001,20001,10500],['m1','gta-heist-mabar-1',1,2500,1500,1500],['login','gta-heist-login-10',1,25000,15000,10500]]){
  order(id,service,q,base);assert.deepEqual(complete(id,base+500),{gross:base+500,worker_share:worker,owner_share:owner});
 }
 order('other','optiwindows',1,100000);assert.deepEqual(complete('other',100500,'other'),{gross:100500,worker_share:0,owner_share:100500});
 order('bad','gta-heist-mabar-10',1,30000);
 assert.throws(()=>db.prepare("INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES('bad',5500,'joki','owner',?)").run(time),/mabar_bonus_invalid/);
 assert.throws(()=>db.exec("UPDATE order_mabar_bonuses SET amount=0 WHERE order_id='bad'"),/mabar_bonus_immutable/);
 assert.throws(()=>db.exec("DELETE FROM order_mabar_bonuses WHERE order_id='m10'"),/mabar_bonus_immutable/);
 const beforeRefund={...db.prepare("SELECT gross,worker_share,owner_share FROM order_settlements WHERE order_id='m10'").get()};
 db.prepare("INSERT INTO completed_refunds VALUES('mabar-refund','m10',1,'fixture-mabar-refund','partial cancellation','owner',?)").run(time+10);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM commission_eligible_settlements WHERE order_id='m10'").get().n,0);
 assert.equal(db.prepare("SELECT worker_share FROM refund_commission_reversals WHERE order_id='m10'").get().worker_share,20000);
 assert.deepEqual({...db.prepare("SELECT gross,worker_share,owner_share FROM order_settlements WHERE order_id='m10'").get()},beforeRefund);
 assert.deepEqual({...db.prepare("SELECT gross,worker_share,owner_share FROM order_settlements WHERE order_id='old'").get()},historic);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}
});

import {mabarPriceValid} from '../v4/business.mjs';
test('Mabar configuration rejects discounts that consume mandatory bonus',()=>{for(const n of [10,20,30,40,50,80,100,120,150]){const id='gta-heist-mabar-'+n,bonus=n/10*5000;assert.equal(mabarPriceValid(id,bonus,0),false);assert.equal(mabarPriceValid(id,bonus+1,0),true);assert.equal(mabarPriceValid(id,bonus*2,50),false);assert.equal(mabarPriceValid(id,bonus*2+2,50),true);}assert.equal(mabarPriceValid('gta-heist-mabar-5',1,90),true);assert.equal(mabarPriceValid('optiwindows',null,0),true);});
