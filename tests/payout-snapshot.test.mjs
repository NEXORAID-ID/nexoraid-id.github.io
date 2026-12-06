import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {payoutOverview} from '../v4/payout-overview.mjs';
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(`CREATE TABLE all_order_settlements(worker_id TEXT,worker_share INTEGER);
 CREATE TABLE payout_requests(id TEXT PRIMARY KEY,worker_id TEXT,amount INTEGER,state TEXT,created_at INTEGER,reviewed_at INTEGER,reference TEXT);
 CREATE TABLE payout_approvals(payout_id TEXT PRIMARY KEY,approved_at INTEGER);`);
 let reads=0;
 const db={prepare(q){reads++;return {bind(...args){return {first:async()=>sql.prepare(q).get(...args)}}}}};
 const get=async(workerId,cursor='')=>{const before=reads;const result=await payoutOverview(db,workerId===null?{role:'owner'}:{role:'worker',id:workerId},cursor);assert.equal(reads-before,1);return result;};
 const earn=(id,n)=>sql.prepare('INSERT INTO all_order_settlements VALUES(?,?)').run(id,n);
 const put=(id,worker,n,state)=>sql.prepare('INSERT INTO payout_requests VALUES(?,?,?,?,1,NULL,?)').run(id,worker,n,state,'private-reference');
 return {sql,get,earn,put};
}
test('empty snapshot returns zero balance and empty history',async t=>{const f=fixture(t);assert.deepEqual(await f.get('a'),{items:[],next:null,balance:{earned:0,paid:0,pending:0,available:0}});});
test('worker sees only own earnings and payout rows; Owner sees aggregate',async t=>{const f=fixture(t);f.earn('a',10000);f.earn('b',20000);f.put('01','a',3000,'paid');f.put('02','b',4000,'pending');const a=await f.get('a');assert.deepEqual(a.balance,{earned:10000,paid:3000,pending:0,available:7000});assert.deepEqual(a.items.map(x=>x.id),['01']);assert.equal('reference' in a.items[0],false);assert.deepEqual((await f.get(null)).balance,{earned:30000,paid:3000,pending:4000,available:23000});});
test('approved pending remains reserved, rejected is excluded',async t=>{const f=fixture(t);f.earn('a',10000);f.put('01','a',5000,'pending');f.put('02','a',2000,'rejected');f.sql.exec("INSERT INTO payout_approvals VALUES('01',7)");const x=await f.get('a');assert.equal(x.balance.available,5000);assert.equal(x.items[0].approved_at,7);assert.equal(x.items[1].approved_at,null);});
test('pagination never truncates balance totals or crosses worker scope',async t=>{const f=fixture(t);f.earn('a',100);for(let i=0;i<55;i++)f.put(String(i).padStart(3,'0'),'a',1,'paid');f.put('999','b',99,'paid');const first=await f.get('a');assert.equal(first.items.length,50);assert.equal(first.next,'049');assert.equal(first.balance.paid,55);const next=await f.get('a',first.next);assert.equal(next.items.length,5);assert.equal(next.next,null);assert.deepEqual(next.balance,first.balance);});
test('payment state transition preserves reserved balance and aligns history',async t=>{const f=fixture(t);f.earn('a',9000);f.put('01','a',8000,'pending');const a=await f.get('a');f.sql.exec("UPDATE payout_requests SET state='paid',reviewed_at=10 WHERE id='01'");const b=await f.get('a');assert.equal(a.balance.available,b.balance.available);assert.deepEqual(b.balance,{earned:9000,paid:8000,pending:0,available:1000});assert.equal(b.items[0].state,'paid');assert.equal(b.items[0].reviewed_at,10);});
test('historical negative balance is reported rather than silently clamped',async t=>{const f=fixture(t);f.earn('a',10);f.put('01','a',20,'paid');assert.equal((await f.get('a')).balance.available,-10);});
