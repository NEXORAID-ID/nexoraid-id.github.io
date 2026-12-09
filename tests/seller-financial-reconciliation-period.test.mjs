import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {reconciliationPeriod,sellerFinancialReconciliation} from '../v4/seller-financial-reconciliation.mjs';
function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 // Minimal read-model fixture: query behavior only, not schema acceptance.
 sqlite.exec(`
 CREATE TABLE all_order_settlements(order_id TEXT,gross INTEGER,worker_share INTEGER,owner_share INTEGER,created_at INTEGER);
 CREATE TABLE order_cost_basis(order_id TEXT,amount INTEGER,created_at INTEGER);
 CREATE TABLE seller_earning_entries(order_id TEXT,amount INTEGER,created_at INTEGER);
 CREATE VIEW seller_earning_status AS SELECT *,0 AS held FROM seller_earning_entries;
 CREATE TABLE seller_payout_balance(order_id TEXT,net_commission INTEGER,facts_valid INTEGER,consumed INTEGER,payable_amount INTEGER,current_reserved INTEGER);
 CREATE TABLE seller_payout_transfer_history(order_id TEXT,amount INTEGER,created_at INTEGER,reconciliation_required INTEGER,overpaid_amount INTEGER);
 CREATE TABLE seller_manual_payout_history(order_id TEXT,amount INTEGER,transferred_at INTEGER,recorded_at INTEGER,reconciliation_required INTEGER,overpaid_amount INTEGER);
 CREATE TABLE seller_refund_adjustments(reduction INTEGER,created_at INTEGER,recognized_at INTEGER);
 CREATE TABLE cash_movements(delta INTEGER,reference TEXT,event_at INTEGER);
 CREATE TABLE operating_expenses(amount INTEGER,created_at INTEGER);
 CREATE TABLE completed_refunds(amount INTEGER,created_at INTEGER);
 CREATE TABLE seller_commission_review_source(order_id TEXT);
 CREATE TABLE cash_opening(id INTEGER,effective_at INTEGER);
 `);
 const db={prepare(q){return {bind(...args){return {async first(){return sqlite.prepare(q).get(...args)}}}}}};
 return {sqlite,db};
}
test('WIB month is half-open and validates calendar input',()=>{
 const dec=reconciliationPeriod('2026-12');
 assert.equal(dec.start,Date.parse('2026-11-30T17:00:00Z')/1000);
 assert.equal(dec.end,reconciliationPeriod('2027-01').start);
 assert.equal(reconciliationPeriod('2026-13'),null);
 assert.equal(reconciliationPeriod('2026-1'),null);
});
test('late cost and late journal are flagged, journal expense recognized only once in journal month',async()=>{
 const {sqlite,db}=fixture(),p=reconciliationPeriod('2026-12'),next=reconciliationPeriod('2027-01');
 try{
 sqlite.prepare('INSERT INTO cash_opening VALUES(1,?)').run(p.start-1);
 sqlite.prepare("INSERT INTO all_order_settlements VALUES('a',100000,10000,90000,?)").run(p.start);
 sqlite.prepare("INSERT INTO order_cost_basis VALUES('a',20000,?)").run(p.end);
 sqlite.prepare("INSERT INTO seller_earning_entries VALUES('a',5000,?)").run(p.end);
 sqlite.prepare("INSERT INTO seller_commission_review_source VALUES('a')").run();
 sqlite.prepare("INSERT INTO cash_movements VALUES(-5000,'payout-a',?)").run(p.end);
 sqlite.prepare("INSERT INTO seller_payout_transfer_history VALUES('a',5000,?,0,0)").run(p.end);
 const d=await sellerFinancialReconciliation(db,p);
 assert.equal(d.gross,100000);assert.equal(d.late_cost_count,1);assert.equal(d.late_cost_amount,20000);
 assert.equal(d.late_seller_journal_count,1);assert.equal(d.late_seller_journal_amount,5000);
 assert.equal(d.seller_commission_recorded,0);assert.equal(d.known_margin_before_unrecorded_costs,70000);
 assert.equal(d.cash_net,0);assert.equal(d.historical_snapshot_certified,false);
 assert.ok(d.reconciliation_flags.includes('cost_recorded_after_period'));
 assert.ok(d.reconciliation_flags.includes('seller_commission_recorded_after_period'));
 const n=await sellerFinancialReconciliation(db,next);
 assert.equal(n.seller_commission_recorded,5000);assert.equal(n.seller_payout_simulated,5000);
 assert.equal(n.cash_net,-5000);assert.equal(n.known_margin_before_unrecorded_costs,-5000);
 assert.equal(n.investor_distribution_authorized,false);
 }finally{sqlite.close()}
});
test('duplicate settlements, invalid cash dates and late opening fail reconciliation',async()=>{
 const {sqlite,db}=fixture(),p=reconciliationPeriod('2026-12');
 try{
 sqlite.prepare('INSERT INTO cash_opening VALUES(1,?)').run(p.start);
 for(let i=0;i<2;i++)sqlite.prepare("INSERT INTO all_order_settlements VALUES('a',100,0,100,?)").run(p.start);
 sqlite.exec("INSERT INTO cash_movements VALUES(100,'bad-date',NULL)");
 const d=await sellerFinancialReconciliation(db,p);
 assert.equal(d.duplicate_settlement_orders,1);
 assert.equal(d.invalid_cash_date_count,1);
 for(const reason of ['duplicate_settlement_order','invalid_cash_event_date','cash_opening_not_before_period'])assert.ok(d.reconciliation_flags.includes(reason));
 assert.equal(d.requires_reconciliation,true);assert.equal(d.net_profit_certified,false);
 }finally{sqlite.close()}
});

test('pre-accrual refund reduction is recognized with the expense, never as an earlier credit',async()=>{
 const {sqlite,db}=fixture(),dec=reconciliationPeriod('2026-12'),jan=reconciliationPeriod('2027-01');
 try{
  sqlite.prepare("INSERT INTO seller_earning_entries VALUES('a',7500,?)").run(jan.start);
  sqlite.prepare('INSERT INTO seller_refund_adjustments VALUES(2500,?,?)').run(dec.end-1,jan.start);
  const earlier=await sellerFinancialReconciliation(db,dec),later=await sellerFinancialReconciliation(db,jan);
  assert.equal(earlier.seller_commission_refund_reduction,0);assert.equal(earlier.known_margin_before_unrecorded_costs,0);
  assert.equal(later.seller_commission_recorded,7500);assert.equal(later.seller_commission_refund_reduction,2500);assert.equal(later.known_margin_before_unrecorded_costs,-5000);
 }finally{sqlite.close()}
});

test('manual payout is cash on transfer date and never a second expense or simulation',async()=>{
 const {sqlite,db}=fixture(),dec=reconciliationPeriod('2026-12'),jan=reconciliationPeriod('2027-01');try{
  sqlite.prepare("INSERT INTO seller_earning_entries VALUES('a',5000,?)").run(dec.end-10);
  sqlite.prepare("INSERT INTO seller_manual_payout_history VALUES('a',5000,?,?,0,0)").run(dec.end-1,jan.start+10);
  sqlite.prepare("INSERT INTO cash_movements VALUES(-5000,'manual-reference',?)").run(dec.end-1);
  const d=await sellerFinancialReconciliation(db,dec,'manual'),j=await sellerFinancialReconciliation(db,jan,'manual');
  assert.equal(d.seller_payout_external,5000);assert.equal(d.seller_payout_simulated,0);assert.equal(d.cash_net,-5000);assert.equal(d.known_margin_before_unrecorded_costs,-5000);assert.equal(d.simulation_only,false);assert.equal(d.investor_distribution_authorized,false);assert.equal(j.seller_payout_external,0);assert.equal(j.known_margin_before_unrecorded_costs,0);
 }finally{sqlite.close()}
});

test('current liabilities use net payable rather than historical held flags or consumed gross',async()=>{
 const {sqlite,db}=fixture();try{
 sqlite.exec("INSERT INTO seller_payout_balance VALUES('reduced',4500,1,0,4500,0),('reserved',3000,1,0,3000,1),('paid',4950,1,1,0,0),('invalid',800,0,0,0,0)");
 const d=await sellerFinancialReconciliation(db,reconciliationPeriod('2026-12'),'manual');
 assert.equal(d.current_unpaid_eligible_journal,7500);assert.equal(d.current_available_payable,4500);assert.equal(d.current_reserved_payable,3000);assert.equal(d.current_held_journal,800);assert.equal(d.current_invalid_unpaid_count,1);
 sqlite.exec("DELETE FROM seller_payout_balance WHERE order_id='invalid'");
 const clean=await sellerFinancialReconciliation(db,reconciliationPeriod('2026-12'),'manual');assert.ok(!clean.reconciliation_flags.includes('held_seller_commission'));
 }finally{sqlite.close()}
});

test('consumed payout with invalid facts and no known overpayment still blocks reconciliation',async()=>{
 const {sqlite,db}=fixture();try{
  sqlite.exec("INSERT INTO seller_manual_payout_history VALUES('a',5000,10,10,1,0)");
  const d=await sellerFinancialReconciliation(db,{start:0,end:100},'manual');
  assert.equal(d.current_transfer_review_count,1);assert.equal(d.current_transfer_reconciliation_exposure,0);
  assert.ok(d.reconciliation_flags.includes('consumed_payout_requires_review'));assert.equal(d.requires_reconciliation,true);
  assert.equal(d.net_profit_certified,false);assert.equal(d.investor_distribution_authorized,false);
 }finally{sqlite.close()}
});

test('overpaid and separately invalid consumed payouts are both visible in reconciliation',async()=>{
 const {sqlite,db}=fixture();try{
  sqlite.exec("INSERT INTO seller_manual_payout_history VALUES('overpaid',5000,10,10,1,50),('invalid',2000,11,11,1,0),('clear',3000,12,12,0,0)");
  const d=await sellerFinancialReconciliation(db,{start:0,end:100},'manual');
  assert.equal(d.current_transfer_review_count,2);assert.equal(d.current_transfer_review_without_known_exposure_count,1);assert.equal(d.current_transfer_reconciliation_exposure,50);
  assert.ok(d.reconciliation_flags.includes('refund_after_transfer'));assert.ok(d.reconciliation_flags.includes('consumed_payout_requires_review'));assert.equal(d.requires_reconciliation,true);assert.equal(d.investor_distribution_authorized,false);
 }finally{sqlite.close()}
});

test('book net profit includes actual recorded modal, operating cost and seller commission exactly once',async()=>{
 const {sqlite,db}=fixture(),p=reconciliationPeriod('2026-12');try{
 sqlite.prepare('INSERT INTO cash_opening VALUES(1,?)').run(p.start-1);
 sqlite.prepare("INSERT INTO all_order_settlements VALUES('a',100500,0,100500,?)").run(p.start+1);
 sqlite.prepare("INSERT INTO order_cost_basis VALUES('a',60000,?)").run(p.start+2);
 sqlite.prepare("INSERT INTO seller_earning_entries VALUES('a',5000,?)").run(p.start+3);
 sqlite.prepare("INSERT INTO seller_commission_review_source VALUES('a')").run();
 sqlite.prepare('INSERT INTO operating_expenses VALUES(2000,?)').run(p.start+4);
 sqlite.prepare("INSERT INTO seller_manual_payout_history VALUES('a',5000,?,?,0,0)").run(p.start+5,p.start+6);
 sqlite.prepare("INSERT INTO cash_movements VALUES(-5000,'fixture-paid',?)").run(p.start+5);
 const x=await sellerFinancialReconciliation(db,p,'manual');assert.equal(x.book_net_profit,33500);assert.equal(x.book_profit_state,'recorded_complete');assert.equal(x.net_profit_certified,false);
 sqlite.exec("DELETE FROM order_cost_basis");const incomplete=await sellerFinancialReconciliation(db,p,'manual');assert.equal(incomplete.book_profit_state,'needs_reconciliation');assert.ok(incomplete.reconciliation_flags.includes('missing_order_cost'));
 }finally{sqlite.close();}
});


test('WEB-261/267: worker commission reversal is recognized once in refund period',async()=>{
 const {sqlite,db}=fixture();try{
 sqlite.exec("CREATE VIEW refund_commission_policy_v34 AS SELECT 34 AS version;CREATE TABLE refund_commission_reversals(order_id TEXT,worker_share INTEGER,first_refund_at INTEGER);INSERT INTO cash_opening VALUES(1,-1);INSERT INTO all_order_settlements VALUES('a',100000,60000,40000,10);INSERT INTO order_cost_basis VALUES('a',0,10);INSERT INTO completed_refunds VALUES(100000,110);INSERT INTO refund_commission_reversals VALUES('a',60000,110);");
 const original=await sellerFinancialReconciliation(db,{start:0,end:100},'manual');
 const refund=await sellerFinancialReconciliation(db,{start:100,end:200},'manual');
 assert.equal(original.book_net_profit,40000);
 assert.equal(original.worker_commission_refund_reduction,0);
 assert.equal(refund.worker_commission_refund_reduction,60000);
 assert.equal(refund.book_net_profit,-40000);
 assert.equal(original.book_net_profit+refund.book_net_profit,0);
 const all=await sellerFinancialReconciliation(db,{start:0,end:200},'manual');assert.equal(all.book_net_profit,0);
 }finally{sqlite.close();}
});
