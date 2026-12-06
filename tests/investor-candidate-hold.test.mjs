import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {investorDistributionCandidateHold,investorAllocationPreview} from '../v4/business.mjs';
test('investor hold detects flags, residual schema, and unavailable inspection',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 const db={prepare(q){return {async first(){return sqlite.prepare(q).get()}}}};
 try{
  assert.equal(await investorDistributionCandidateHold(db,{}),false);
  assert.equal(await investorDistributionCandidateHold(db,{SELLER_MANUAL_PAYOUT_ENABLED:'true'}),true);
  assert.equal(await investorDistributionCandidateHold(db,{SELLER_LEDGER_CANDIDATE_ENABLED:'true'}),true);
  assert.equal(await investorDistributionCandidateHold(db,{SELLER_TRANSFER_SIMULATION_ENABLED:'true',PUBLIC_ORIGIN:'https://production.invalid'}),true);
  for(const table of ['seller_earning_entries','seller_payout_transfers','seller_payout_receipts']){
   sqlite.exec('CREATE TABLE '+table+'(id TEXT)');
   assert.equal(await investorDistributionCandidateHold(db,{SELLER_LEDGER_CANDIDATE_ENABLED:'false',SELLER_TRANSFER_SIMULATION_ENABLED:'false'}),true);
   sqlite.exec('DROP TABLE '+table);
  }
  assert.equal(await investorDistributionCandidateHold(db,{}),false);
  assert.equal(await investorDistributionCandidateHold({prepare(){throw Error('unavailable')}},{}),true);
  assert.equal(await investorDistributionCandidateHold({prepare(){return {async first(){return null}}}},{}),true);
 }finally{sqlite.close()}
});

test('investor preview uses approved 70/25/5 only on internally reconciled ended period, never authorizes cash',()=>{
 const report={payout_mode:'manual',simulation_only:false,requires_reconciliation:false,reconciliation_flags:[],known_margin_before_unrecorded_costs:1000000};
 const capital={remaining:10000000,agreement_verified:1,later_distributions:0};
 const x=investorAllocationPreview(report,capital,{periodEnded:true});assert.deepEqual(x.allocation,{owner_share:700000,investor_share:250000,principal_return:50000});assert.equal(x.authorization,false);
 assert.deepEqual(investorAllocationPreview(report,{...capital,remaining:3000},{periodEnded:true}).allocation,{owner_share:747000,investor_share:250000,principal_return:3000});
 for(const [r,c,p] of [[{...report,simulation_only:true},capital,true],[{...report,requires_reconciliation:true,reconciliation_flags:['missing_order_cost']},capital,true],[report,{...capital,agreement_verified:0},true],[report,{...capital,later_distributions:1},true],[report,{...capital,remaining:0},true],[report,capital,false],[{...report,known_margin_before_unrecorded_costs:-1},capital,true]]){const d=investorAllocationPreview(r,c,{periodEnded:p});assert.equal(d.allocation,null);assert.equal(d.authorization,false);assert.ok(d.flags.length);}
});
