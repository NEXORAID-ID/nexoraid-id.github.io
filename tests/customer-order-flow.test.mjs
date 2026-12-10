import test from 'node:test';import assert from 'node:assert/strict';import {customerOrderStep} from '../v4/portal-core.mjs';
test('customer next action follows canonical status, never encourages duplicate payment',()=>{const o={status:'claimed',payment_state:'quoted',invoice_amount:15000};assert.equal(customerOrderStep(o).label,'Bayar tagihan');assert.equal(customerOrderStep({...o,payment_claimed:1}).label,'Menunggu verifikasi pembayaran');assert.equal(customerOrderStep({...o,status:'cancelled'}).step,0);assert.equal(customerOrderStep({...o,status:'completed'}).step,4);assert.equal(customerOrderStep({...o,payment_state:'paid'}).step,3);assert.equal(customerOrderStep({status:'requested'}).step,1);assert.equal(customerOrderStep({...o,invoice_amount:null}).step,1);});
test('zero outstanding balance never instructs a further transfer',()=>assert.notEqual(customerOrderStep({status:'claimed',payment_state:'quoted',invoice_amount:10000,outstanding_amount:0}).label,'Bayar tagihan'));

test('WEB-166: an inconsistent processing order never promises work or asks for duplicate payment',()=>{
 for(const payment_state of ['quoted','refunded',null,undefined]){const state=customerOrderStep({status:'processing',payment_state,invoice_amount:10000,payment_claimed:1});assert.equal(state.label,'Status perlu diperiksa');assert.match(state.hint,/jangan transfer ulang/);}
 assert.equal(customerOrderStep({status:'processing',payment_state:'paid'}).label,'Sedang dikerjakan');
});
