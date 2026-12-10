import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import {ticketLifecycle} from '../v4/ticket-lifecycle.mjs';
import {closureFence} from '../v4/ticket-closure-fence.mjs';
import {ticketLinks} from '../v4/ticket-links.mjs';
const owner='111111111111111111',worker='222222222222222222',customer='333333333333333333',guild='1487728359482851348',channel='444444444444444444',transcript='555555555555555555',message='666666666666666666',id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',cid='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
async function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 const dir=new URL('../v4/migrations/',import.meta.url);
 for(const n of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort())sql.exec(await readFile(new URL(n,dir),'utf8'));
 for(const [who,role] of [[owner,'customer'],[worker,'worker'],[customer,'customer']])sql.prepare('INSERT INTO users VALUES(?,?,?,?)').run(who,who,role,1);
 sql.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,assigned_to,created_at,updated_at) VALUES(?,?,'gta-heist',1,'Rp12500',12500,'claimed',?,1,1)").run(id,customer,worker);
 sql.prepare("INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES(?,12500,'joki',?,1)").run(id,owner);
 sql.prepare('INSERT INTO order_ticket_links VALUES(?,?,?,?,?,?)').run(id,customer,guild,channel,'0001',1);
 sql.prepare('UPDATE web_ticket_outbox SET channel_id=?,message_id=?,delivered_at=1 WHERE order_id=?').run(channel,'777777777777777777',id);
 const db={prepare(q){return {args:[],bind(...args){this.args=args;return this;},async first(){return sql.prepare(q).get(...this.args)||null;},async run(){return {meta:{changes:Number(sql.prepare(q).run(...this.args).changes)}};}};},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const identity={closure_id:cid,customer_id:customer,channel_id:channel,ticket_id:'0001'};
 const receipt={transcript_channel_id:transcript,transcript_message_id:message};
 const call=(action,extra={})=>ticketLifecycle(db,{...identity,...receipt,action,...extra},guild,owner,10);
 const pay=()=>sql.prepare("INSERT INTO order_receipts VALUES(?,?,?,?,?,?)").run('cccccccc-cccc-4ccc-8ccc-cccccccccccc',id,12500,'verified-fixture',owner,2);
 return {sql,db,identity,receipt,call,pay};
}
test('close and reopen preserve active order; only exact verified deletion settles once',async()=>{
 const {sql,db,identity,receipt,call,pay}=await fixture();try{
 assert.equal((await call('ticket-lifecycle-close')).status,409);pay();
 assert.equal((await call('ticket-lifecycle-close')).body.state,'closed_pending_delete');
 assert.equal((await call('ticket-lifecycle-close')).body.state,'closed_pending_delete');
 assert.equal(sql.prepare('SELECT status FROM orders').get().status,'claimed');
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM order_settlements').get().n,0);
 assert.equal((await closureFence(db,{...identity,...receipt,action:'closure-finish'},guild,10)).status,409);
 assert.equal((await call('ticket-lifecycle-reopen')).body.state,'reopened');
 assert.equal((await call('ticket-lifecycle-reopen')).body.state,'reopened');
 assert.equal((await call('ticket-lifecycle-close')).status,409);
 const newId='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
 const next=(action,extra={})=>call(action,{closure_id:newId,...extra});
 assert.equal((await next('ticket-lifecycle-close')).status,200);
 assert.equal((await next('ticket-lifecycle-finish',{discord_deleted:true})).status,409);
 assert.equal((await next('ticket-lifecycle-prepare')).body.state,'prepared');
 assert.equal((await next('ticket-lifecycle-prepare')).body.state,'prepared');
 assert.equal((await next('ticket-lifecycle-reopen')).status,409);
 assert.equal((await next('ticket-lifecycle-finish')).status,409);
 assert.equal((await next('ticket-lifecycle-finish',{discord_deleted:true,transcript_message_id:'888888888888888888'})).status,409);
 assert.equal(sql.prepare('SELECT status FROM orders').get().status,'claimed');
 assert.equal((await next('ticket-lifecycle-finish',{discord_deleted:true})).body.state,'deleted');
 assert.equal((await next('ticket-lifecycle-finish',{discord_deleted:true})).body.state,'deleted');
 assert.equal(sql.prepare('SELECT status FROM orders').get().status,'completed');
 const link=await ticketLinks({p:'/api/orders/'+id+'/ticket',m:'GET',user:{role:'customer',id:customer},env:{DB:db},bot:false});assert.deepEqual(await link.json(),{ticket:null,sync:'archived',can_link:false});
 const s=sql.prepare('SELECT gross,worker_share,owner_share FROM order_settlements').get();assert.equal(s.gross,12500);assert.equal(s.worker_share,7500);assert.equal(s.owner_share,5000);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM order_settlements').get().n,1);
 assert.match(sql.prepare('SELECT evidence FROM order_work').get().evidence,/SYSTEM: verified ticket deletion/);
 }finally{sql.close();}
});
test('unpaid or unresolved complaints never authorize deletion',async()=>{const {sql,call,pay}=await fixture();try{assert.equal((await call('ticket-lifecycle-close')).status,409);pay();sql.prepare("INSERT INTO support_cases(id,order_id,customer_id,kind,message,created_at) VALUES(?,?,?,'complaint','Synthetic open complaint',3)").run('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',id,customer);assert.equal((await call('ticket-lifecycle-close')).status,409);}finally{sql.close();}});

test('concurrent close replay cannot resurrect a closure ID after another request reopens it',async()=>{
 const {sql,db,call,pay}=await fixture();try{
 pay();
 const realBatch=db.batch.bind(db);let intercepted=false;
 db.batch=async stmts=>{
  if(!intercepted){intercepted=true;db.batch=realBatch;
   assert.equal((await call('ticket-lifecycle-close')).body.state,'closed_pending_delete');
   assert.equal((await call('ticket-lifecycle-reopen')).body.state,'reopened');
  }
  return realBatch(stmts);
 };
 assert.equal((await call('ticket-lifecycle-close')).status,409);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM ticket_closure_fences').get().n,0);
 assert.equal(sql.prepare('SELECT status FROM orders').get().status,'claimed');
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM order_settlements').get().n,0);
 }finally{sql.close();}
});

test('unfenced cancellation burns the original UUID in both close protocols without settling orders',async()=>{
 const {sql,db,identity,call,pay}=await fixture();try{
 const cancel=(extra={})=>closureFence(db,{...identity,action:'closure-cancel-unfenced',...extra},guild,10);
 assert.equal((await cancel()).body.state,'unfenced_cancelled');assert.equal((await cancel()).body.state,'unfenced_cancelled');
 assert.equal((await cancel({channel_id:transcript})).status,409);
 pay();
 assert.equal((await call('ticket-lifecycle-close')).status,409);
 assert.equal((await closureFence(db,{...identity,action:'closure-begin'},guild,10)).status,409);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM ticket_closure_fences').get().n,0);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM order_settlements').get().n,0);
 const nextId='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
 assert.equal((await call('ticket-lifecycle-close',{closure_id:nextId})).body.state,'closed_pending_delete');
 assert.equal((await cancel({closure_id:nextId})).status,409);
 }finally{sql.close();}
});
test('verified-delete fence wins against attempted unfenced cancellation',async()=>{
 const {sql,db,identity,call,pay}=await fixture();try{
 pay();assert.equal((await call('ticket-lifecycle-close')).body.state,'closed_pending_delete');
 assert.equal((await closureFence(db,{...identity,action:'closure-cancel-unfenced'},guild,10)).status,409);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM ticket_closure_fences').get().n,1);
 assert.equal(sql.prepare('SELECT status FROM orders').get().status,'claimed');
 }finally{sql.close();}
});

test('ticket lifecycle refuses a partial cancellation or underfunded payment even with paid marker',async()=>{const {sql,call,pay}=await fixture();try{pay();sql.exec("DROP VIEW order_payment_totals;CREATE VIEW order_payment_totals AS SELECT order_id,amount AS invoice_amount,amount-1 AS received,0 AS excess_returned,0 AS partial_returned FROM order_finance");assert.equal((await call('ticket-lifecycle-close')).status,409);assert.equal(sql.prepare('SELECT COUNT(*) n FROM ticket_closure_fences').get().n,0);}finally{sql.close();}});
