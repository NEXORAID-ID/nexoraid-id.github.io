import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {assignmentAccessSnapshot} from '../v4/assignment-access-snapshot.mjs';
import {ticketQueue} from '../v4/ticket-queue.mjs';
const guild='1487728359482851348',customer='111111111111111111',channel='222222222222222222',worker='333333333333333333',other='444444444444444444',ticket='1001';
const body={action:'assignment-access-snapshot',customer_id:customer,channel_id:channel,ticket_id:ticket};
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec('CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,status TEXT,assigned_to TEXT);CREATE TABLE order_ticket_links(order_id TEXT,guild_id TEXT,customer_id TEXT,channel_id TEXT,ticket_id TEXT);CREATE TABLE web_ticket_outbox(order_id TEXT,channel_id TEXT,message_id TEXT,delivered_at INTEGER);CREATE TABLE ticket_closure_fences(guild_id TEXT,customer_id TEXT,channel_id TEXT,ticket_id TEXT,closed_at INTEGER);');
 const add=(n,{c=customer,ch=channel,t=ticket,status='processing',assignee=worker,linked=true,delivered=true}={})=>{
  sql.prepare('INSERT INTO orders VALUES(?,?,?,?)').run(id(n),c,status,assignee);
  if(linked)sql.prepare('INSERT INTO order_ticket_links VALUES(?,?,?,?,?)').run(id(n),guild,c,ch,t);
  sql.prepare('INSERT INTO web_ticket_outbox VALUES(?,?,?,?)').run(id(n),ch,'55555555555555555'+n,delivered?1:null);
 };
 const db={prepare(q){return{bind(...args){return{async first(){return sql.prepare(q).get(...args)}}}}}};
 const call=(b=body,maintenance=false)=>assignmentAccessSnapshot(db,b,guild,maintenance);
 return {sql,db,add,call};
}
test('permission snapshot includes all acknowledged orders, is scoped and read-only',async()=>{
 const {sql,db,add,call}=fixture();try{
  add(1);add(2,{status:'completed',assignee:other});add(3,{c:other,ch:'666666666666666666',t:'1002'});
  const x=await call();assert.equal(x.status,200);assert.equal(x.body.complete,true);assert.equal(x.body.customer_id,customer);assert.deepEqual(x.body.orders.map(o=>o.id),[id(1),id(2)]);
  const r=await ticketQueue({db,m:'POST',readBody:async()=>body});assert.equal(r.status,200);assert.deepEqual(await r.json(),x.body);
  assert.equal((await call({...body,customer_id:other})).status,409);
  assert.equal((await call({...body,ticket_id:'bad'})).status,400);
  assert.equal((await call(body,true)).status,503);
  assert.equal(sql.prepare('SELECT count(*) n FROM orders').get().n,3);
 }finally{sql.close();}
});
test('permission snapshot rejects foreign mapping, undelivered, fenced or duplicate records',async()=>{
 for(const mutate of [
  ({add})=>add(2,{c:other}),
  ({add})=>add(2,{ch:'666666666666666666',t:'1002'}),
  ({add})=>add(2,{delivered:false}),
  ({add})=>add(2,{assignee:null}),
  ({add})=>add(2,{assignee:customer}),
  ({sql})=>sql.prepare('INSERT INTO ticket_closure_fences VALUES(?,?,?,?,NULL)').run(guild,customer,channel,ticket),
  ({sql})=>sql.exec('INSERT INTO order_ticket_links SELECT * FROM order_ticket_links'),
  ({sql})=>sql.exec('UPDATE web_ticket_outbox SET channel_id=NULL'),
  ({sql})=>sql.exec("UPDATE order_ticket_links SET guild_id='999999999999999999'"),
  ({add,sql})=>{add(2,{linked:false});sql.prepare('INSERT INTO order_ticket_links VALUES(?,?,?,?,?)').run(id(2),'999999999999999999',customer,'666666666666666666','1002');}
 ]){
  const f=fixture();try{f.add(1);mutate(f);assert.equal((await f.call()).status,409);}finally{f.sql.close();}
 }
 const empty=fixture();try{assert.equal((await empty.call()).status,409);}finally{empty.sql.close();}
});

test('scoped capability reports actual maintenance and exclusive dispatch without database writes',async()=>{
 for(const maintenance of [true,false])for(const exclusive of [true,false]){
  const r=await ticketQueue({db:null,m:'POST',readBody:async()=>({action:'assignment-access-capability'}),maintenance,exclusive});
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{ok:true,read_only:true,mode:'scoped_v1',maintenance,random_assignment_exclusive:exclusive});
 }
});

test('unlinked active order produces explicit revoke-only snapshot and never claims completeness',async()=>{
 const f=fixture();try{
  f.add(1);f.add(2,{linked:false});
  const r=await f.call();assert.equal(r.status,200);assert.equal(r.body.complete,false);assert.equal(r.body.revocation_only,true);assert.deepEqual(r.body.orders.map(o=>o.id),[id(1)]);
  f.sql.prepare('INSERT INTO order_ticket_links VALUES(?,?,?,?,?)').run(id(2),guild,customer,channel,ticket);
  const complete=await f.call();assert.equal(complete.body.complete,true);assert.equal(complete.body.revocation_only,undefined);assert.equal(complete.body.orders.length,2);
 }finally{f.sql.close();}
});

test('versioned permission snapshot covers 101 orders without partial grants and rejects global duplicate messages',async()=>{const f=fixture();try{for(let n=1;n<=101;n++)f.add(n);assert.equal((await f.call()).status,409);const v2={...body,snapshot_version:2};const res=await f.call(v2);assert.equal(res.status,200);assert.equal(res.body.snapshot_count,101);assert.equal(res.body.complete,true);assert.equal(res.body.orders.length,101);f.add(102,{c:other,ch:'666666666666666666',t:'1002'});f.sql.prepare('UPDATE web_ticket_outbox SET message_id=? WHERE order_id=?').run('555555555555555551',id(102));assert.equal((await f.call(v2)).status,409);assert.equal((await f.call({...body,snapshot_version:3})).status,400);}finally{f.sql.close();}});
