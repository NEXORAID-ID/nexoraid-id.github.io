import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {payoutOverview} from '../v4/payout-overview.mjs';
test('payout balance and paginated requests are one consistent, role-scoped read',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE all_order_settlements(worker_id TEXT,worker_share INTEGER);CREATE TABLE payout_requests(id TEXT,worker_id TEXT,amount INTEGER,state TEXT,created_at INTEGER,reviewed_at INTEGER);CREATE TABLE payout_approvals(payout_id TEXT,approved_at INTEGER);INSERT INTO all_order_settlements VALUES('a',100000),('b',90000);INSERT INTO payout_requests VALUES('1','a',20000,'paid',1,2),('2','a',10000,'pending',1,NULL),('3','a',5000,'rejected',1,2),('4','b',50000,'pending',1,NULL);INSERT INTO payout_approvals VALUES('2',3);");
 let reads=0;
 const db={prepare(q){reads++;return {bind(...args){return {async first(){return sql.prepare(q).get(...args)}}}}}};
 const self=await payoutOverview(db,{role:'worker',id:'a'});
 assert.equal(reads,1);assert.deepEqual(self.balance,{earned:100000,paid:20000,pending:10000,available:70000});
 assert.deepEqual(self.items.map(x=>x.id),['1','2','3']);assert.equal(self.items[1].approved_at,3);assert.equal(self.next,null);
 const owner=await payoutOverview(db,{role:'owner',id:'owner'});assert.equal(reads,2);assert.deepEqual(owner.balance,{earned:190000,paid:20000,pending:60000,available:110000});
 const former=await payoutOverview(db,{role:'customer',id:'b'});assert.equal(former.balance.available,40000);assert.deepEqual(former.items.map(x=>x.id),['4']);
 const unknown=await payoutOverview(db,{role:'seller',id:'other'});assert.deepEqual(unknown.balance,{earned:0,paid:0,pending:0,available:0});assert.deepEqual(unknown.items,[]);
 for(let i=0;i<60;i++)sql.prepare("INSERT INTO payout_requests VALUES(?,'a',1,'pending',1,NULL)").run('x'+String(i).padStart(2,'0'));
 const page=await payoutOverview(db,{role:'worker',id:'a'}),rest=await payoutOverview(db,{role:'worker',id:'a'},page.next);
 assert.equal(page.items.length,50);assert.equal(rest.items.length,13);assert.equal(rest.next,null);assert.equal(page.balance.pending,10060);assert.deepEqual(page.balance,rest.balance);
 assert.equal(new Set([...page.items,...rest.items].map(x=>x.id)).size,63);
 }finally{sql.close();}
});

test('refund recovery is not netted against a different worker entitlement',async()=>{
 const s=new DatabaseSync(':memory:');try{
 s.exec("CREATE TABLE commission_eligible_settlements(worker_id TEXT,worker_share INTEGER);CREATE TABLE payout_requests(id TEXT,worker_id TEXT,amount INTEGER,state TEXT,created_at INTEGER,reviewed_at INTEGER);CREATE TABLE payout_approvals(payout_id TEXT,approved_at INTEGER);CREATE TABLE worker_commission_balance_v34(worker_id TEXT,earned INTEGER,paid INTEGER,pending INTEGER);INSERT INTO commission_eligible_settlements VALUES('b',100000);INSERT INTO payout_requests VALUES('p','a',20000,'paid',1,2);INSERT INTO worker_commission_balance_v34 VALUES('a',0,20000,0),('b',100000,0,0);");
 const db={prepare(q){return {bind(...args){return {async first(){return s.prepare(q).get(...args)}}}}}};
 const owner=await payoutOverview(db,{role:'owner'},'',true);assert.equal(owner.balance.refund_recovery_due,20000);assert.equal(owner.balance.available,80000);assert.equal(owner.balance.available_for_new_requests,100000);assert.equal(owner.balance.entitlement_shortfall,20000);
 const a=await payoutOverview(db,{role:'worker',id:'a'},'',true);assert.equal(a.balance.refund_recovery_due,20000);assert.equal(a.balance.available,-20000);
 const b=await payoutOverview(db,{role:'worker',id:'b'},'',true);assert.equal(b.balance.refund_recovery_due,0);assert.equal(b.balance.available,100000);
 }finally{s.close()}
});

test('payout history sorts by creation time, not random UUID',async()=>{const sql=new DatabaseSync(':memory:');try{sql.exec("CREATE TABLE all_order_settlements(worker_id TEXT,worker_share INTEGER);CREATE TABLE payout_requests(id TEXT,worker_id TEXT,amount INTEGER,state TEXT,created_at INTEGER,reviewed_at INTEGER);CREATE TABLE payout_approvals(payout_id TEXT,approved_at INTEGER);INSERT INTO payout_requests VALUES('z','a',1,'pending',1,NULL),('a','a',1,'pending',3,NULL),('b','a',1,'pending',2,NULL),('foreign','b',1,'pending',4,NULL)");const db={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)}}}}}};assert.deepEqual((await payoutOverview(db,{role:'worker',id:'a'})).items.map(x=>x.id),['a','b','z']);assert.deepEqual((await payoutOverview(db,{role:'worker',id:'a'},'b')).items.map(x=>x.id),['z']);assert.deepEqual((await payoutOverview(db,{role:'worker',id:'a'},'foreign')).items,[]);}finally{sql.close();}});
