import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {investorDistributionCandidateHold} from '../v4/business.mjs';
test('investor hold detects flags, residual schema, and unavailable inspection',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 const db={prepare(q){return {async first(){return sqlite.prepare(q).get()}}}};
 try{
  assert.equal(await investorDistributionCandidateHold(db,{}),false);
  assert.equal(await investorDistributionCandidateHold(db,{SELLER_LEDGER_CANDIDATE_ENABLED:'true'}),true);
  assert.equal(await investorDistributionCandidateHold(db,{SELLER_TRANSFER_SIMULATION_ENABLED:'true',PUBLIC_ORIGIN:'https://production.invalid'}),true);
  for(const table of ['seller_earning_entries','seller_payout_transfers']){
   sqlite.exec('CREATE TABLE '+table+'(id TEXT)');
   assert.equal(await investorDistributionCandidateHold(db,{SELLER_LEDGER_CANDIDATE_ENABLED:'false',SELLER_TRANSFER_SIMULATION_ENABLED:'false'}),true);
   sqlite.exec('DROP TABLE '+table);
  }
  assert.equal(await investorDistributionCandidateHold(db,{}),false);
  assert.equal(await investorDistributionCandidateHold({prepare(){throw Error('unavailable')}},{}),true);
  assert.equal(await investorDistributionCandidateHold({prepare(){return {async first(){return null}}}},{}),true);
 }finally{sqlite.close()}
});
