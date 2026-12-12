import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {requestOwnerTicket,machineOwnerCommands} from '../v4/owner-ticket-commands.mjs';
test('owner dashboard command is scoped, single claim, and does not complete an order',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE audit_events(id INTEGER PRIMARY KEY AUTOINCREMENT,actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE orders(id TEXT,customer_id TEXT,status TEXT);CREATE TABLE order_ticket_links(order_id TEXT,customer_id TEXT,guild_id TEXT,channel_id TEXT,ticket_id TEXT);CREATE TABLE web_ticket_outbox(order_id TEXT,channel_id TEXT,delivered_at INTEGER,message_id TEXT);CREATE TABLE ticket_closure_fences(closure_id TEXT,customer_id TEXT,guild_id TEXT,channel_id TEXT,ticket_id TEXT,closed_at INTEGER);");
 const order={id:'order',customer_id:'222222222222222222'},user={id:'111111111111111111',role:'owner'},g='1487728359482851348',ch='333333333333333333';
 sql.prepare('INSERT INTO orders VALUES(?,?,?)').run(order.id,order.customer_id,'claimed');sql.prepare('INSERT INTO order_ticket_links VALUES(?,?,?,?,?)').run(order.id,order.customer_id,g,ch,'ticket');sql.prepare('INSERT INTO web_ticket_outbox VALUES(?,?,1,?)').run(order.id,ch,'1524898826903752865');
 let beforeClaim=null;const db={prepare(q){return{bind(...a){return{first:async()=>sql.prepare(q).get(...a)||null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{if(beforeClaim&&q.includes("'ticket:owner-command:claimed',CAST")){const f=beforeClaim;beforeClaim=null;f();}return {meta:{changes:Number(sql.prepare(q).run(...a).changes)}}}}}}}};
 const req=(action,role='owner')=>requestOwnerTicket({db,order,user:{...user,role},body:{action},time:1000});
 sql.prepare("INSERT INTO web_ticket_outbox VALUES('foreign',?,1,?)").run(ch,'1524898826903752865');assert.equal((await req('close')).status,409);sql.exec("DELETE FROM web_ticket_outbox WHERE order_id='foreign'");assert.equal((await req('close','worker')).status,403);assert.equal((await req('delete')).status,409);assert.equal((await req('close')).status,202);assert.equal((await req('close')).status,409);
 const list=await(await machineOwnerCommands(db,{action:'owner-ticket-commands'},1001)).json();assert.equal(list.commands.length,1);const {id}=list.commands[0];assert.equal(list.commands[0].actor_id,user.id);assert.equal(list.commands[0].channel_id,ch);
 assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-claim',id},1002)).status,200);assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-claim',id},1002)).status,409);
 assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-result',id,result:'done'},1003)).status,200);assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-result',id,result:'done'},1003)).status,409);
 assert.equal(sql.prepare('SELECT status FROM orders').get().status,'claimed');
 assert.equal((await req('close')).status,202);
 const second=(await(await machineOwnerCommands(db,{action:'owner-ticket-commands'},1004)).json()).commands[0];
 beforeClaim=()=>sql.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES('system:ticket-lifecycle',?,?,1004)").run('ticket:lifecycle:'+g+':'+order.customer_id+':'+ch+':ticket:reopen','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
 assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-claim',id:second.id},1005)).status,409);
 await machineOwnerCommands(db,{action:'owner-ticket-commands'},1301);
 assert.equal(sql.prepare("SELECT action FROM audit_events WHERE target_id=? ORDER BY id DESC LIMIT 1").get(String(second.id)).action,'ticket:owner-command:expired');
 for(let i=0;i<6;i++)sql.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(?,'ticket:owner-command:request:close:'||?, ?,1302)").run(user.id,ch,order.id);
 // Malformed records cannot hide valid commands or crash the list.
 sql.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(?,?,?,1303)").run(user.id,'ticket:owner-command:request:close:'+ch+':open-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',order.id);
 const next=(await(await machineOwnerCommands(db,{action:'owner-ticket-commands'},1304)).json()).commands;assert.equal(next.length,1);assert.equal(next[0].generation,'open-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
 const lost=next[0].id;assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-claim',id:lost},1305)).status,200);
 const afterTimeout=await(await machineOwnerCommands(db,{action:'owner-ticket-commands'},1906)).json();assert.equal(afterTimeout.commands.some(x=>x.id===lost),false);
 assert.equal(sql.prepare("SELECT action FROM audit_events WHERE target_id=? ORDER BY id DESC LIMIT 1").get(String(lost)).action,'ticket:owner-command:uncertain');
 assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-result',id:lost,result:'done'},1907)).status,409);
 assert.equal((await machineOwnerCommands(db,{action:'owner-ticket-claim',id:lost},1907)).status,409);
 assert.equal(sql.prepare('SELECT status FROM orders').get().status,'claimed');
 }finally{sql.close()}
});