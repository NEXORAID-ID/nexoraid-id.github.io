import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteSellerSalesCommission as quote,SELLER_DEFAULT_RATE_BPS} from '../v4/seller-commission-candidate.mjs';
test('Owner default is 5 percent and explicit SKU rates override it',()=>{
 assert.equal(SELLER_DEFAULT_RATE_BPS,500);
 assert.deepEqual(quote({kind:'product',sellingPrice:100000}),{sellingPrice:100000,approvedRateBps:500,commission:5000});
 assert.equal(quote({kind:'non_joki',sellingPrice:200000}).commission,10000);
 assert.equal(quote({kind:'product',sellingPrice:100000,approvedRateBps:0}).commission,0);
 assert.deepEqual(quote({kind:'product',sellingPrice:100000,approvedRateBps:500}),{sellingPrice:100000,approvedRateBps:500,commission:5000});
});
test('explicit SKU rates differ without changing the default',()=>{
 assert.equal(quote({kind:'non_joki',sellingPrice:200000,approvedRateBps:300}).commission,6000);
 assert.equal(quote({kind:'product',sellingPrice:200000,approvedRateBps:700}).commission,14000);
});
test('joki and unclassified sale kinds never use product sales quote',()=>{
 for(const kind of ['joki','seller','fee','unknown',null])assert.equal(quote({kind,sellingPrice:100000,approvedRateBps:500}),null);
});
test('invalid amounts and rates fail closed',()=>{
 for(const sellingPrice of [-1,1.5,1000000000,'100000',NaN])assert.equal(quote({kind:'product',sellingPrice,approvedRateBps:500}),null);
 for(const approvedRateBps of [-1,1.5,10001,'500',NaN,null])assert.equal(quote({kind:'product',sellingPrice:100000,approvedRateBps}),null);
});
test('fractional rupiah needs an approved rounding policy; no silent rounding',()=>{
 assert.equal(quote({kind:'product',sellingPrice:14999,approvedRateBps:500}),null);
 assert.equal(quote({kind:'product',sellingPrice:15000,approvedRateBps:500}).commission,750);
});
