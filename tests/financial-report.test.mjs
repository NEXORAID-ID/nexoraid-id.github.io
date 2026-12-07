import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {financialReport} from '../v4/financial-report.mjs';
test('financial totals, contribution margins and daily cash use exactly one read snapshot',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec(`CREATE TABLE all_order_settlements(order_id TEXT,gross INTEGER,worker_share INTEGER,owner_share INTEGER,created_at INTEGER);
 CREATE TABLE order_cost_basis(order_id TEXT,amount INTEGER);
 CREATE TABLE operating_expenses(amount INTEGER,created_at INTEGER);
 CREATE TABLE cash_order_movements(kind TEXT,delta INTEGER,event_at INTEGER);
 CREATE TABLE completed_refunds(amount INTEGER,created_at INTEGER);
 CREATE TABLE payout_requests(state TEXT,amount INTEGER,reviewed_at INTEGER);
 CREATE TABLE cash_movements(delta INTEGER,event_at INTEGER,kind TEXT);`);
 const start=Date.parse('2025-12-31T17:00:00Z')/1000,end=start+86400;
 sql.prepare("INSERT INTO all_order_settlements VALUES('a',100500,60000,40500,?),('b',100500,40000,60500,?),('excluded',999,0,999,?)").run(start,start+1,end);
 sql.exec("INSERT INTO order_cost_basis VALUES('a',15000)");
 sql.prepare('INSERT INTO operating_expenses VALUES(5000,?),(999,?)').run(start,end);
 sql.prepare("INSERT INTO cash_order_movements VALUES('payment',201000,?),('refund',-10000,?)").run(start,start+1);
 sql.prepare('INSERT INTO completed_refunds VALUES(10000,?)').run(start+1);
 sql.prepare("INSERT INTO payout_requests VALUES('paid',20000,?),('pending',30000,?)").run(start+2,start+2);
 sql.prepare('INSERT INTO cash_movements(delta,event_at) VALUES(201000,?),(-10000,?),(-5000,?),(-20000,?),(999,?)').run(start,start+1,start+2,start+2,end);
 let reads=0;
 const db={prepare(q){reads++;return {bind(...args){return {async first(){return sql.prepare(q).get(...args)}}}}}};
 const r=await financialReport(db,{start,end});assert.equal(reads,1);
 assert.equal(r.gross,201000);assert.equal(r.worker_share,100000);assert.equal(r.owner_share,101000);
 assert.equal(r.cost_basis_total,15000);assert.equal(r.settlement_count,2);assert.equal(r.cost_basis_recorded,1);assert.equal(r.unattributed_owner_share,60500);assert.equal(r.settlement_mismatch_count,0);assert.equal(r.cost_basis_missing,1);assert.equal(r.known_contribution_margin,25500);
 assert.equal(r.expenses,5000);assert.equal(r.received,201000);assert.equal(r.refunded,10000);assert.equal(r.completed_refund_cost,10000);assert.equal(r.paid_out,20000);assert.equal(r.seller_paid_out,0);assert.equal(r.total_team_paid_out,20000);assert.equal(r.recorded_margin,86000);
 assert.deepEqual(r.daily,[{day:'2026-01-01',gross:201000,owner_share:101000}]);
 assert.deepEqual(r.cash_month,{incoming:201000,outgoing:35000,net:166000,movement_count:4});
 assert.deepEqual(r.cash_daily,[{day:'2026-01-01',...r.cash_month}]);
 sql.prepare("INSERT INTO cash_movements VALUES(-2500,?,'seller:payout')").run(start+2);const seller=await financialReport(db,{start,end});assert.equal(seller.seller_paid_out,2500);assert.equal(seller.total_team_paid_out,22500);
 const annual=await financialReport(db,{start,end,annual:true});assert.equal(annual.daily[0].day,'2026-01');assert.equal(annual.cash_daily[0].day,'2026-01');
 sql.prepare("INSERT INTO all_order_settlements VALUES('bad',100,25,50,?)").run(end);const inconsistent=await financialReport(db,{start:end,end:end+1});assert.equal(inconsistent.settlement_mismatch_count,1);assert.equal(inconsistent.unattributed_owner_share,1049);assert.equal(inconsistent.settlement_count,2);
 const empty=await financialReport(db,{start:end+1,end:end+2});assert.equal(empty.recorded_margin,0);assert.equal(empty.cost_basis_missing,0);assert.deepEqual(empty.daily,[]);assert.deepEqual(empty.cash_daily,[]);assert.deepEqual(empty.cash_month,{incoming:0,outgoing:0,net:0,movement_count:0});
 }finally{sql.close();}
});
