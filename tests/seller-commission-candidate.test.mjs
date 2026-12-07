import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteSellerSalesCommission as quote,SELLER_DEFAULT_RATE_BPS,sellerRefundCommission} from '../v4/seller-commission-candidate.mjs';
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
test('Owner nearest rupiah policy rounds half up and respects integer bounds',()=>{
 for(const [sellingPrice,commission] of [[9,0],[10,1],[11,1],[14999,750],[15000,750],[999999999,50000000]])assert.equal(quote({kind:'product',sellingPrice}).commission,commission);
 assert.equal(quote({kind:'product',sellingPrice:999999999,approvedRateBps:10000}).commission,999999999);
});
test('cumulative proportional refunds avoid repeated rounding and exclude fee above principal',()=>{
 for(const [cumulativeRefund,retained,reduction] of [[0,750,0],[1,750,0],[10,750,0],[11,749,1],[1000,700,50],[15000,0,750],[15500,0,750]])assert.deepEqual(sellerRefundCommission({sellingPrice:15000,cumulativeRefund}),{original:750,retainedPrincipal:Math.max(0,15000-cumulativeRefund),retained,reduction});
 assert.equal(sellerRefundCommission({sellingPrice:15000,cumulativeRefund:-1}),null);
 assert.equal(sellerRefundCommission({sellingPrice:15000,approvedRateBps:0,cumulativeRefund:100}).reduction,0);
});

test('Owner reconfirmed non-joki 5 percent excludes checkout fee and has no Rp10,000 sales commission cap',()=>{
 for(const [principal,expected] of [[9000,450],[50000,2500],[100000,5000],[500000,25000],[1000000,50000]]){
  const invoice=principal+500;
  const result=quote({kind:'non_joki',sellingPrice:principal});
  assert.equal(result.commission,expected);
  assert.equal(principal-result.commission+500+result.commission,invoice);
 }
});
