import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {business} from '../v4/business.mjs';
import {payoutOverview} from '../v4/payout-overview.mjs';
const stats=x=>{x.sort((a,b)=>a-b);return {p50_ms:+x[Math.floor(x.length*.5)].toFixed(2),p95_ms:+x[Math.floor(x.length*.95)].toFixed(2)}};
test('schema 35 synthetic load: bounded notification payload, role isolation and payout read timing',async t=>{
 const s=new DatabaseSync(':memory:');try{
 s.exec('PRAGMA foreign_keys=ON');const dir=new URL('../v4/migrations/',import.meta.url);
 for(const n of readdirSync(dir).filter(n=>n.endsWith('.sql')).sort())s.exec(readFileSync(new URL(n,dir),'utf8'));
 s.exec('BEGIN');const u=s.prepare("INSERT INTO users(id,display_name,role,created_at) VALUES(?,?,?,1)"),o=s.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES(?,?,'optiwindows',1,'Fixture',10000,'requested',1,1)"),a=s.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(?,'order:create',?,?)");
 u.run('owner','Fixture owner','customer');u.run('worker','Fixture worker','worker');
 for(let i=0;i<200;i++){const id='buyer-'+i,order='order-'+i;u.run(id,'Fixture','customer');o.run(order,id);for(let j=0;j<20;j++)a.run(id,order,j+1);}
 s.exec('COMMIT');
 let reads=0;const DB={prepare(q){let args=[];return {bind(...v){args=v;return this},async first(){reads++;return s.prepare(q).get(...args)||null},async all(){reads++;return {results:s.prepare(q).all(...args)}}}}};
 const read=(role,id,summary)=>business({p:'/api/business/notifications',m:'GET',url:new URL('https://fixture.invalid/?summary='+summary),user:{role,id},env:{DB,WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true'}});
 const owner=[],customer=[],payout=[];
 for(let i=0;i<30;i++){
  let at=performance.now();const x=await(await read('owner','owner',1)).json();owner.push(performance.now()-at);assert.equal(x.unread,4000);assert.deepEqual(x.items,[]);
  at=performance.now();const y=await(await read('customer','buyer-'+i,0)).json();customer.push(performance.now()-at);assert.equal(y.unread,20);assert.equal(y.items.length,20);assert.ok(y.items.every(e=>e.target_id==='order-'+i));
  at=performance.now();const z=await payoutOverview(DB,{role:'worker',id:'worker'},'',true);payout.push(performance.now()-at);assert.equal(z.balance.available,0);
 }
 reads=0;const badge=await(await read('owner','owner','1&badge=1')).json();assert.equal(reads,1);assert.equal(badge.unread,100);assert.deepEqual(badge.items,[]);assert.equal(badge.overdue,null);
 for(const role of ['customer','seller']){const scoped=await(await read(role,'buyer-1','1&badge=1')).json();assert.equal(scoped.unread,20);assert.deepEqual(scoped.items,[]);}
 s.prepare('INSERT INTO notification_reads(user_id,last_id) VALUES(?,?)').run('buyer-1',25);
 reads=0;const scopedBadge=await(await read('customer','buyer-1','1&badge=1')).json();assert.equal(reads,1);assert.equal(scopedBadge.unread,15);assert.equal(scopedBadge.latest,25);assert.deepEqual(scopedBadge.items,[]);
 const exact=await(await read('owner','owner',1)).json();assert.equal(exact.unread,4000);
 const queryPlan=s.prepare("EXPLAIN QUERY PLAN SELECT * FROM audit_events WHERE target_id=? ORDER BY id DESC LIMIT 20").all('order-1').map(x=>x.detail);
 t.diagnostic(JSON.stringify({scope:'in_memory_sqlite_not_production',orders:200,audit_events:4000,iterations:30,owner_notification_summary:stats(owner),customer_notification:stats(customer),worker_payout:stats(payout),query_plan:queryPlan}));
 assert.deepEqual(s.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{s.close();}
});
