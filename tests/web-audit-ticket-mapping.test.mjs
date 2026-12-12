import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {ticketLinks} from '../v4/ticket-links.mjs';
test('only verified customer mapping and complete delivery expose private ticket; legacy linking is machine-only',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 const id='00000000-0000-4000-8000-000000000001',buyer='444444444444444444',guild='1487728359482851348',channel='1524898826903752864';
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_ticket_links(order_id TEXT,customer_id TEXT,guild_id TEXT,channel_id TEXT,ticket_id TEXT,linked_at INTEGER);CREATE TABLE web_ticket_outbox(order_id TEXT,delivered_at INTEGER,channel_id TEXT,message_id TEXT,attempts INTEGER);CREATE TABLE ticket_closure_fences(guild_id TEXT,channel_id TEXT,ticket_id TEXT,customer_id TEXT,closed_at INTEGER)");
 sql.prepare("INSERT INTO orders VALUES(?,?,NULL,'requested')").run(id,buyer);
 const DB={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)||null}}}}}};
 const read=async()=>await(await ticketLinks({p:'/api/orders/'+id+'/ticket',m:'GET',user:{id:buyer,role:'customer'},env:{DB},bot:false})).json();
 assert.equal((await read()).can_link,false);
 const denied=await ticketLinks({p:'/api/orders/'+id+'/ticket',m:'POST',user:{id:buyer,role:'customer'},env:{DB},bot:false,readBody:async()=>({channel_id:channel})});assert.equal(denied.status,403);
 const botDenied=await ticketLinks({p:'/api/orders/'+id+'/ticket',m:'POST',user:{id:buyer,role:'customer'},env:{DB},bot:true,readBody:async()=>({channel_id:channel})});assert.equal(botDenied.status,403);
 sql.prepare('INSERT INTO order_ticket_links VALUES(?,?,?,?,?,1)').run(id,'foreign',guild,channel,'ticket');
 sql.prepare("INSERT INTO web_ticket_outbox VALUES(?,1,?,'1524898826903752865',1)").run(id,channel);
 let d=await read();assert.equal(d.sync,'needs_review');assert.equal(d.ticket,null);assert.equal(d.can_link,false);
 sql.prepare('UPDATE order_ticket_links SET customer_id=?').run(buyer);d=await read();assert.equal(d.sync,'delivered');assert.equal(d.ticket.channel_id,channel);
 sql.prepare("INSERT INTO web_ticket_outbox VALUES('foreign-order',1,?,'1524898826903752865',1)").run(channel);d=await read();assert.equal(d.sync,'needs_review');assert.equal(d.ticket,null);sql.exec("DELETE FROM web_ticket_outbox WHERE order_id='foreign-order'");
 sql.prepare("INSERT INTO order_ticket_links VALUES('foreign-order',?,'999999999999999999',?,'other',1)").run(buyer,channel);d=await read();assert.equal(d.sync,'needs_review');assert.equal(d.ticket,null);sql.exec("DELETE FROM order_ticket_links WHERE order_id='foreign-order'");
 sql.exec('UPDATE web_ticket_outbox SET message_id=NULL');d=await read();assert.equal(d.sync,'needs_review');assert.equal(d.ticket,null);
 sql.exec('UPDATE web_ticket_outbox SET delivered_at=NULL');d=await read();assert.equal(d.ticket,null);assert.equal(d.can_link,false);
 }finally{sql.close();}
});
