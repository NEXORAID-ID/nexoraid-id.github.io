import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {requestOwnerTicket,machineOwnerCommands} from '../v4/owner-ticket-commands.mjs';
test('owner dashboard command is scoped, single claim, and does not complete an order',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE audit_events(id INTEGER PRIMARY KEY AUTOINCREMENT,actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE orders(id TEXT,customer_id TEXT,status TEXT);CREATE TABLE order_ticket_links(order_id TEXT,customer_id TEXT,guild_id TEXT,channel_id TEXT,ticket_id TEXT);CREATE TABLE web_ticket_outbox(order_id TEXT,channel_id TEXT,delivered_at INTEGER,message_id TEXT);CREATE TABLE ticket_closure_fences(closure_id TEXT,customer_id TEXT,guild_id TEXT,channel_id TEXT,ticket_id TEXT,closed_at INTEGER);");
 const order={id:'order',customer_id:'222222222222222222'},user={id:'111111111111111111',role:'owner'},g='1487728359482851348',ch='333333333333333333';
 sql.prepare('INSERT INTO orders VALUES(?,?,?)').run(order.id,order.customer_id,'claimed');sql.prepare('INSERT INTO order_ticket_links VALUES(?,?,?,?,?)').run(order.id,order.customer_id,g,ch,'ticket');sql.prepare('INSERT INTO web_ticket_outbox VALUES(?,?,1,?)').run(order.id,ch,'message');
 const db={prepare(q){return{bind(...a){return{first:async()=>sql.prepare(q).get(...a)||null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>({meta:{changes:Number(sql.prepare(q).run(...a).changes)}})}}}}};
 const req=(action,role='owner')=>requestOwnerTicket({db,order,user:{...user,role},body:{action},time:1000});
 assert.equal((await req('close','worker')).status,403);assert.equal((await req('delete')).status,409);assert.equal((await req('close')).status,202);assert.equal((await req('close')).status,409);
 const list=await(await machineOwnerCommands(db,{action:'owner-ticket-commands'},1001)).json();assert.equal(list.commands.length,1);const {id}=list.commands[0];assert.equal(list.commands[0].actor_id,user.id);assert.equal(list.commands[0].channel_id,ch);
 assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-claim',id},1002)).status,200);assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-claim',id},1002)).status,409);
 assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-result',id,result:'done'},1003)).status,200);assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-result',id,result:'done'},1003)).status,409);
 assert.equal(sql.prepare('SELECT status FROM orders').get().status,'claimed');
 }finally{sql.close()}
});