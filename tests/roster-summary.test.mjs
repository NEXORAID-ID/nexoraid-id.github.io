import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {ticketQueue} from '../v4/ticket-queue.mjs';
test('versioned roster summary keeps exact totals beyond 50 and old client fails closed',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY,display_name TEXT,role TEXT);CREATE TABLE worker_presence(worker_id TEXT,available INTEGER,updated_at INTEGER);CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE audit_events(actor_id TEXT,target_id TEXT,created_at INTEGER,action TEXT);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE order_finance(order_id TEXT,state TEXT);CREATE TABLE order_work(order_id TEXT,worker_id TEXT);CREATE TABLE all_order_settlements(order_id TEXT,created_at INTEGER)");
 for(let i=0;i<63;i++){const id=String(100000000000000000n+BigInt(i));sql.prepare("INSERT INTO users VALUES(?,?,'worker')").run(id,'Worker '+i);sql.prepare("INSERT INTO worker_presence VALUES(?,?,1000)").run(id,i<55?1:0);}
 const owner='100000000000000062',suspended='100000000000000061';sql.prepare('INSERT INTO account_suspensions VALUES(?)').run(suspended);sql.prepare("INSERT INTO orders VALUES('o','c','100000000000000000','claimed')").run();
 const plans=[];
 const db={prepare(q){return{args:[],bind(...a){this.args=a;return this;},async all(){
  const results=sql.prepare(q).all(...this.args);
  if(q.startsWith('WITH roster AS')){
   const baseline=q.replace('WITH roster AS MATERIALIZED (','WITH roster AS (');
   assert.deepEqual(results,sql.prepare(baseline).all(...this.args),'materialization preserves every summary row and order');
   const details=sql.prepare('EXPLAIN QUERY PLAN '+q).all(...this.args).map(x=>x.detail);
   plans.push(details);
  }
  return {results};
 }};},async batch(xs){return Promise.all(xs.map(x=>x.all()));}};
 const call=(action,summary,page)=>ticketQueue({db,m:'POST',readBody:async()=>({action,...(summary?{roster_summary:1}:{}),...(page===undefined?{}:{roster_page:page})}),owner,maintenance:true,clock:()=>1000});
 assert.equal((await call('operational-status',false)).status,503);assert.equal((await call('ticket-monitor',false)).status,503);
 const a=await(await call('operational-status',true)).json();assert.equal(a.ok,true);assert.equal(a.maintenance,true);assert.equal(a.total,61);assert.equal(a.online,55);assert.equal(a.available,54);assert.equal(a.workers.length,50);assert.equal(a.roster_omitted,11);assert.equal(a.workers.every(x=>x.online),true);assert.deepEqual(Object.keys(a.workers[0]).sort(),['available','name','online']);
 const pages=[];for(const page of [1,2,3,4]){const r=await call('operational-status',true,page);assert.equal(r.status,200);pages.push(await r.json());}
 assert.deepEqual(pages.map(x=>x.workers.length),[20,20,20,1]);assert.deepEqual(pages.map(x=>x.roster_pages),[4,4,4,4]);assert.deepEqual(pages.map(x=>x.roster_page),[1,2,3,4]);assert.ok(pages.every(x=>x.total===61&&x.roster_page_size===20));
 const pageNames=pages.flatMap(x=>x.workers.map(w=>w.name));assert.equal(pageNames.length,61);assert.equal(new Set(pageNames).size,61);
 assert.equal((await call('operational-status',true,5)).status,404);
 for(const page of [0,1.5,1001])assert.equal((await call('operational-status',true,page)).status,400);
 assert.equal((await call('operational-status',false,2)).status,400);
 const b=await(await call('ticket-monitor',true)).json();assert.equal(b.roster_total,61);assert.equal(b.roster_omitted,11);assert.equal(b.workers[0].active,1);assert.equal(b.active,1);assert.equal(b.quote,1);
 assert.equal(plans.length,7);for(const plan of plans)assert.ok(plan.some(x=>x==='MATERIALIZE roster'),'roster must evaluate its correlated attendance/capacity/load expressions once');
 sql.prepare("UPDATE users SET display_name='' WHERE id=?").run('100000000000000060');assert.equal((await call('operational-status',true)).status,503);assert.equal((await call('ticket-monitor',true)).status,503);
 }finally{sql.close();}
});
