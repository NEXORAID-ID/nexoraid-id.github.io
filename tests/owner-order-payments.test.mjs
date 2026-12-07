import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {ownerOrderPayments} from '../v4/financial-report.mjs';
test('verified receipts appear before settlement; pending claims and payouts do not count as receipts',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT,status TEXT);CREATE TABLE order_payment_totals(order_id TEXT,received INTEGER,excess_returned INTEGER,partial_returned INTEGER);CREATE TABLE cash_order_movements(kind TEXT,delta INTEGER);INSERT INTO orders VALUES('a','processing'),('b','requested'),('c','completed'),('d','cancelled');INSERT INTO order_payment_totals VALUES('a',100500,500,0),('b',0,0,0),('c',50000,0,0),('d',10000,0,10000);INSERT INTO cash_order_movements VALUES('payment',100500),('payment',50000),('payment',10000),('refund',-500),('refund',-10000),('payout',-5000);");
 const db={prepare:q=>({first:async()=>sql.prepare(q).get()})};
 assert.deepEqual({...await ownerOrderPayments(db)},{received:160500,refunded:10500,net_received:150000,active_received_orders:1,active_received:100000});
 sql.exec("UPDATE orders SET status='completed' WHERE id='a'");const x=await ownerOrderPayments(db);assert.equal(x.received,160500);assert.equal(x.active_received,0);assert.equal(x.active_received_orders,0);
 sql.exec('DELETE FROM cash_order_movements;DELETE FROM order_payment_totals');assert.deepEqual({...await ownerOrderPayments(db)},{received:0,refunded:0,net_received:0,active_received_orders:0,active_received:0});
 }finally{sql.close();}
});
