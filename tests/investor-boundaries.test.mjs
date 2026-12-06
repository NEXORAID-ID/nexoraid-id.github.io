import test from 'node:test';
import assert from 'node:assert/strict';
import {splitInvestor} from '../v4/business.mjs';
test('investor split conserves integer rupiah and caps final principal recovery',()=>{
 assert.deepEqual(splitInvestor(1000000,10000000),{owner_share:700000,investor_share:250000,principal_return:50000});
 assert.deepEqual(splitInvestor(1000000,3000),{owner_share:747000,investor_share:250000,principal_return:3000});
 for(const profit of [1,19,20,21,99,101,999999999]){
  for(const remaining of [1,7,50000,999999999]){
   const x=splitInvestor(profit,remaining);
   assert.equal(x.owner_share+x.investor_share+x.principal_return,profit);
   assert.ok(x.principal_return>=0&&x.principal_return<=remaining);
   assert.equal(x.investor_share,Math.floor(profit*25/100));
   assert.equal(x.principal_return,Math.min(remaining,Math.floor(profit*5/100)));
  }
 }
});
test('distribution fails closed after principal fully returned or on malformed amounts',()=>{
 for(const [profit,remaining] of [[1000,0],[1000,-1],[1000,1.5],[0,1000],[1.5,1000],[1000000000,1000],['1000',1000]])assert.equal(splitInvestor(profit,remaining),null);
});
