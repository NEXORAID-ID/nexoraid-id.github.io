import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {collaboration} from '../v4/collaboration.mjs';
test('messages and calendar use scoped stable keyset pagination including identical deadlines',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,assigned_to TEXT,status TEXT,service_id TEXT);CREATE TABLE order_finance(order_id TEXT,state TEXT,amount INTEGER);CREATE TABLE audit_events(target_id TEXT,action TEXT);CREATE TABLE order_messages(id INTEGER PRIMARY KEY,order_id TEXT,actor_id TEXT,visibility TEXT,message TEXT,created_at INTEGER);CREATE TABLE order_attachments(id TEXT,order_id TEXT,kind TEXT,mime TEXT,bytes BLOB,created_at INTEGER);CREATE TABLE order_plans(order_id TEXT,priority TEXT,due_at INTEGER)");
 const key=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),due=Date.parse('2026-12-10T00:00:00Z')/1000;
 const order=sql.prepare("INSERT INTO orders VALUES(? ,?,NULL,'requested','fixture')"),plan=sql.prepare("INSERT INTO order_plans VALUES(?,'normal',?)");
 for(let i=1;i<=205;i++){order.run(key(i),i===3?'other':'buyer');plan.run(key(i),due);}
 const msg=sql.prepare("INSERT INTO order_messages VALUES(?,?,'actor',?,'text',1)");
 for(let i=1;i<=205;i++)msg.run(i,key(1),i===3?'internal':'shared');
 const DB={prepare(q){return{bind(...args){return{async first(){return sql.prepare(q).get(...args)||null},async all(){return{results:sql.prepare(q).all(...args)}}}}}}};
 const call=async(p,query='',role='customer',id='buyer')=>collaboration({p,m:'GET',url:new URL('https://fixture.invalid'+p+query),user:{role,id},env:{DB}});
 const path='/api/collaboration/orders/'+key(1)+'/overview';let page=await(await call(path)).json(),ids=page.messages.map(x=>x.id);while(page.messages_next){page=await(await call(path,'?messages_before='+page.messages_next)).json();ids.push(...page.messages.map(x=>x.id));}
 assert.equal(ids.length,204);assert.equal(new Set(ids).size,204);assert.ok(!ids.includes(3));assert.equal((await call(path,'?messages_before=x')).status,400);assert.equal((await call(path,'?messages_before=10','customer','other')).status,404);
 const cal='/api/collaboration/calendar';let d=await(await call(cal,'?month=2026-12')).json();assert.equal(d.items.length,200);const more=await(await call(cal,'?month=2026-12&after='+encodeURIComponent(d.next))).json();assert.equal(more.items.length,4);assert.equal(more.next,null);assert.equal(new Set([...d.items,...more.items].map(x=>x.id)).size,204);
 }finally{sql.close();}
});
