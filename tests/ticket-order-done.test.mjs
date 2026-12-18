import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {completeTicketOrder} from '../v4/ticket-order-done.mjs';
const owner='111111111111111111',worker='222222222222222222',manager='333333333333333333',customer='444444444444444444',guild='1487728359482851348',id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',channel='555555555555555555',message='666666666666666666',command='777777777777777777';
const b={channel_id:channel,ticket_id:'1001',order_message_id:message,command_message_id:command};
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec("CREATE TABLE users(id TEXT,role TEXT);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE orders(id TEXT PRIMARY KEY,status TEXT,assigned_to TEXT,customer_id TEXT,updated_at INTEGER);CREATE TABLE order_ticket_links(order_id TEXT,customer_id TEXT,guild_id TEXT,channel_id TEXT,ticket_id TEXT);CREATE TABLE web_ticket_outbox(order_id TEXT,channel_id TEXT,message_id TEXT,delivered_at INTEGER);CREATE TABLE order_finance(order_id TEXT,state TEXT,amount INTEGER,paid_by TEXT,payment_ref TEXT,paid_at INTEGER,kind TEXT);CREATE TABLE order_payment_totals(order_id TEXT,received INTEGER,excess_returned INTEGER);CREATE TABLE ticket_closure_fences(guild_id TEXT,channel_id TEXT,ticket_id TEXT,customer_id TEXT,closed_at INTEGER);CREATE TABLE payment_claims(order_id TEXT);CREATE TABLE order_refunds(order_id TEXT);CREATE TABLE completed_refunds(order_id TEXT);CREATE TABLE receipt_refunds(order_id TEXT,kind TEXT);CREATE TABLE support_cases(order_id TEXT,state TEXT,kind TEXT);CREATE TABLE seller_order_fees(order_id TEXT);CREATE TABLE order_receipts(order_id TEXT,actor_id TEXT,created_at INTEGER,reference TEXT);CREATE TABLE audit_events(actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE order_work(order_id TEXT PRIMARY KEY,worker_id TEXT,evidence TEXT,submitted_at INTEGER);CREATE TABLE settlements(order_id TEXT PRIMARY KEY);CREATE TRIGGER completion AFTER UPDATE OF status ON orders WHEN NEW.status='completed' AND OLD.status<>NEW.status BEGIN INSERT INTO settlements VALUES(NEW.id);END;");
 sql.prepare("INSERT INTO users VALUES(?, 'worker'),(?,'customer'),(?,'customer')").run(worker,manager,customer);sql.prepare("INSERT INTO management_grants VALUES(?)").run(manager);sql.prepare("INSERT INTO orders VALUES(?,'processing',?,?,1)").run(id,worker,customer);sql.prepare("INSERT INTO order_ticket_links VALUES(?,?,?,?,'1001')").run(id,customer,guild,channel);sql.prepare("INSERT INTO web_ticket_outbox VALUES(?,?,?,1)").run(id,channel,message);sql.prepare("INSERT INTO order_finance VALUES(?,'paid',100500,?,'ref',1,'joki')").run(id,owner);sql.prepare("INSERT INTO order_payment_totals VALUES(?,100500,0)").run(id);
 const db={prepare:q=>({bind:(...args)=>({first:async()=>sql.prepare(q).get(...args),run:()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})})}),batch:async xs=>{sql.exec('BEGIN');try{const out=xs.map(x=>x.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
 return {sql,db};
}
test('staff ticket done settles once, records chat attestation, and supports exact replay',async()=>{for(const user of [{id:worker,role:'worker'},{id:manager,role:'management'},{id:owner,role:'owner'}]){const {sql,db}=fixture();try{assert.equal((await completeTicketOrder(db,user,id,b,owner,10)).status,200);assert.equal(sql.prepare('SELECT status FROM orders').get().status,'completed');assert.equal(sql.prepare('SELECT count(*) n FROM settlements').get().n,1);assert.equal(sql.prepare('SELECT worker_id FROM order_work').get().worker_id,worker);assert.equal((await completeTicketOrder(db,user,id,b,owner,11)).body.replayed,true);assert.equal(sql.prepare('SELECT count(*) n FROM audit_events').get().n,1);}finally{sql.close();}}});
test('wrong role, wrong ticket, unpaid, refund or closure cannot settle',async()=>{for(const [user,body,sqlPatch,expected] of [[{id:customer,role:'customer'},b,'',403],[{id:customer,role:'worker'},b,'',409],[{id:worker,role:'worker'},{...b,channel_id:customer},'',409],[{id:worker,role:'worker'},b,"UPDATE order_finance SET state='quoted'",409],[{id:worker,role:'worker'},b,"INSERT INTO support_cases VALUES('"+id+"','open','refund')",409],[{id:worker,role:'worker'},b,"INSERT INTO ticket_closure_fences VALUES('"+guild+"','"+channel+"','1001','"+customer+"',NULL)",409]]){const {sql,db}=fixture();try{if(sqlPatch)sql.exec(sqlPatch);assert.equal((await completeTicketOrder(db,user,id,body,owner,10)).status,expected);assert.equal(sql.prepare('SELECT count(*) n FROM settlements').get().n,0);assert.equal(sql.prepare('SELECT count(*) n FROM order_work').get().n,0);}finally{sql.close();}}});

test('order done accepts a verified legacy ticket ID but refuses ambiguous channel mapping',async()=>{const {sql,db}=fixture();try{sql.exec("UPDATE order_ticket_links SET ticket_id='legacy-ticket_1'");sql.prepare("INSERT INTO order_ticket_links VALUES(?,?,?,?,?)").run('foreign',customer,guild,channel,'different');assert.equal((await completeTicketOrder(db,{id:worker,role:'worker'},id,{...b,ticket_id:'legacy-ticket_1'},owner,10)).status,409);sql.exec("DELETE FROM order_ticket_links WHERE order_id='foreign'");assert.equal((await completeTicketOrder(db,{id:worker,role:'worker'},id,{...b,ticket_id:'legacy-ticket_1'},owner,10)).status,200);}finally{sql.close();}});

test('forged owner role and duplicate delivered message cannot complete order',async()=>{for(const patch of ['owner','duplicate']){const {sql,db}=fixture();try{if(patch==='duplicate')sql.prepare('INSERT INTO web_ticket_outbox VALUES(?,?,?,1)').run('another',channel,message);const actor=patch==='owner'?{id:customer,role:'owner'}:{id:owner,role:'owner'};assert.equal((await completeTicketOrder(db,actor,id,b,owner,10)).status,409);assert.equal(sql.prepare('SELECT count(*) n FROM settlements').get().n,0);assert.equal(sql.prepare('SELECT count(*) n FROM order_work').get().n,0);}finally{sql.close();}}});

test('one Discord completion command can settle only one canonical order, while exact replay remains idempotent',async()=>{
 const {sql,db}=fixture(),user={id:owner,role:'owner'},id2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',message2='888888888888888888',command2='999999999999999999';
 try{
  sql.prepare("INSERT INTO orders VALUES(?,'processing',?,?,1)").run(id2,worker,customer);
  sql.prepare("INSERT INTO order_ticket_links VALUES(?,?,?,?,'1001')").run(id2,customer,guild,channel);
  sql.prepare("INSERT INTO web_ticket_outbox VALUES(?,?,?,1)").run(id2,channel,message2);
  sql.prepare("INSERT INTO order_finance VALUES(?,'paid',100500,?,'ref2',1,'joki')").run(id2,owner);
  sql.prepare("INSERT INTO order_payment_totals VALUES(?,100500,0)").run(id2);
  assert.equal((await completeTicketOrder(db,user,id,b,owner,10)).status,200);
  assert.equal((await completeTicketOrder(db,user,id2,{...b,order_message_id:message2},owner,11)).status,409);
  assert.equal(sql.prepare('SELECT status FROM orders WHERE id=?').get(id2).status,'processing');
  assert.equal(sql.prepare('SELECT count(*) n FROM order_work').get().n,1);
  assert.equal(sql.prepare('SELECT count(*) n FROM settlements').get().n,1);
  assert.equal((await completeTicketOrder(db,user,id,b,owner,12)).body.replayed,true);
  assert.equal((await completeTicketOrder(db,user,id2,{...b,order_message_id:message2,command_message_id:command2},owner,13)).status,200);
  assert.equal(sql.prepare('SELECT count(*) n FROM settlements').get().n,2);
 }finally{sql.close();}
});
test('an already ambiguous command audit cannot return a successful replay',async()=>{
 const {sql,db}=fixture(),user={id:owner,role:'owner'};
 try{
  assert.equal((await completeTicketOrder(db,user,id,b,owner,10)).status,200);
  sql.prepare('INSERT INTO audit_events VALUES(?,?,?,?)').run(owner,'order:done:discord:'+command,'another',11);
  assert.equal((await completeTicketOrder(db,user,id,b,owner,12)).status,409);
  assert.equal(sql.prepare('SELECT count(*) n FROM settlements').get().n,1);
 }finally{sql.close();}
});
