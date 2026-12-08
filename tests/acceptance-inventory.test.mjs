import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {acceptanceCounters,acceptanceInventoryQuery,inspectAcceptanceInventory} from '../v4/scripts/acceptance-inventory.mjs';
test('schema 34 aggregate acceptance query is read-only and empty finance is not acceptance',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('PRAGMA foreign_keys=ON');
  const dir=new URL('../v4/migrations/',import.meta.url);
  for(const n of readdirSync(dir).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL(n,dir),'utf8'));
  const before=db.prepare('SELECT total_changes() n').get().n;
  const data=inspectAcceptanceInventory(db.prepare(acceptanceInventoryQuery()).all());
  assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
  assert.equal(data.structurallyConsistent,true);
  assert.deepEqual(data.financeEventCoverage,{settlement:false,sellerEarning:false,sellerPayout:false,workerPayout:false});
  assert.equal(data.actualTransactionUatVerified,false);assert.equal(data.netProfitCertified,false);assert.equal(data.historicalArchiveComplete,false);
 }finally{db.close();}
});
test('acceptance aggregate distinguishes invariant failures from operational review and rejects malformed data',()=>{
 const zeros=Object.fromEntries(Object.keys(acceptanceCounters).map(k=>[k,0]));
 const valid=inspectAcceptanceInventory([{...zeros,settlements:1,missing_cost:1,seller_payout_reconciliation:1,active_orders_pending:1}]);
 assert.equal(valid.structurallyConsistent,true);assert.deepEqual(valid.review,['missing_cost','seller_payout_reconciliation','active_orders_pending']);assert.equal(valid.financeEventCoverage.settlement,true);assert.equal(valid.netProfitCertified,false);
 for(const key of ['settlement_mismatch','duplicate_settlement_orders','duplicate_cash_references','seller_refunded_payable','seller_payout_receipt_mismatch','delivered_link_mismatch']){
  const bad=inspectAcceptanceInventory([{...zeros,[key]:1}]);assert.equal(bad.structurallyConsistent,false);assert.deepEqual(bad.anomalies,[key]);
 }
 for(const value of [-1,0.5,'0',null,undefined,Infinity])assert.throws(()=>inspectAcceptanceInventory([{...zeros,settlements:value}]));
 assert.throws(()=>inspectAcceptanceInventory([{...zeros,private:'never output'}]));
 assert.throws(()=>inspectAcceptanceInventory([]));
});
