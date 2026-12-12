import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {deletionCompletionReadiness} from '../v4/ticket-closure-status.mjs';
const identity={customer_id:'customer',channel_id:'channel',ticket_id:'ticket'},guild='guild';
function fixture(){const sql=new DatabaseSync(':memory:');sql.exec(`
 CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,status TEXT,assigned_to TEXT);
 CREATE TABLE order_ticket_links(order_id TEXT PRIMARY KEY,customer_id TEXT,guild_id TEXT,channel_id TEXT,ticket_id TEXT);
 CREATE TABLE web_ticket_outbox(order_id TEXT PRIMARY KEY,channel_id TEXT,delivered_at INTEGER,message_id TEXT);
 CREATE TABLE order_finance(order_id TEXT PRIMARY KEY,state TEXT,paid_by TEXT,kind TEXT);
 CREATE TABLE payment_claims(order_id TEXT); CREATE TABLE order_refunds(order_id TEXT);
 CREATE TABLE completed_refunds(order_id TEXT); CREATE TABLE seller_order_fees(order_id TEXT);
 INSERT INTO orders VALUES('a','customer','claimed','worker');
 INSERT INTO order_ticket_links VALUES('a','customer','guild','channel','ticket');
 INSERT INTO web_ticket_outbox VALUES('a','channel',1,'1524898826903752865');
 INSERT INTO order_finance VALUES('a','paid','owner','joki');
 `);const db={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)}}}}}};return {sql,check:()=>deletionCompletionReadiness(db,identity,guild)};}
test('paid assigned mapped orders are candidates, not authorization to delete or complete',async()=>{const {sql,check}=fixture();try{const r=await check();assert.equal(r.eligible,false);assert.equal(r.deletion_candidate,true);assert.equal(r.deletion_authorized,false);assert.equal(r.ready_for_ticket_completion,1);assert.equal(sql.prepare('SELECT status FROM orders').get().status,'claimed');}finally{sql.close()}});
test('unpaid, pending proof, unassigned, refund, incomplete seller policy and unmatched active orders block deletion completion',async()=>{for(const statement of ["UPDATE order_finance SET state='quoted'","UPDATE order_finance SET paid_by=NULL","UPDATE orders SET assigned_to=NULL","INSERT INTO payment_claims VALUES('a')","INSERT INTO order_refunds VALUES('a')","INSERT INTO completed_refunds VALUES('a')","UPDATE order_finance SET kind='seller'","UPDATE web_ticket_outbox SET delivered_at=NULL","UPDATE web_ticket_outbox SET message_id=\u0027message\u0027","INSERT INTO web_ticket_outbox VALUES(\u0027b\u0027,\u0027other\u0027,1,\u00271524898826903752865\u0027)","INSERT INTO order_ticket_links VALUES(\u0027b\u0027,\u0027customer\u0027,\u0027foreign\u0027,\u0027channel\u0027,\u0027other\u0027); INSERT INTO orders VALUES(\u0027b\u0027,\u0027customer\u0027,\u0027cancelled\u0027,NULL)","INSERT INTO orders VALUES('b','customer','requested',NULL)"]){const {sql,check}=fixture();try{sql.exec(statement);const r=await check();assert.equal(r.deletion_candidate,false,statement);assert.equal(r.deletion_authorized,false);}finally{sql.close()}}});
