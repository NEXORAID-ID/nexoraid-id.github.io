import test from 'node:test';import assert from 'node:assert/strict';import {ticketQueue} from '../v4/ticket-queue.mjs';
const identity={action:'message-status',customer_id:'111111111111111111',channel_id:'222222222222222222',ticket_id:'0001'};
test('message status is read-only and scoped to acknowledged canonical mappings',async()=>{let calls=0;const db={prepare(sql){calls++;assert.match(sql,/q\.delivered_at IS NOT NULL/);assert.match(sql,/order_payment_totals/);assert.match(sql,/payment_status/);assert.match(sql,/l\.customer_id=\?/);assert.match(sql,/l\.channel_id=\?/);assert.match(sql,/l\.ticket_id=\?/);return {bind(...args){assert.deepEqual(args,['1487728359482851348',identity.customer_id,identity.channel_id,identity.ticket_id]);return {all:async()=>({results:[{id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',status:'cancelled',payment_status:'cancelled',assigned_to:null,updated_at:1,message_id:'333333333333333333'}]})};}}}};const r=await ticketQueue({db,m:'POST',readBody:async()=>identity,maintenance:true});assert.equal(r.status,200);const data=await r.json();assert.equal(data.orders[0].status,'cancelled');assert.equal(data.orders[0].payment_status,'cancelled');assert.equal(calls,1);});
test('invalid mapping never reads database',async()=>{const r=await ticketQueue({db:{prepare(){throw Error('unexpected query')}},m:'POST',readBody:async()=>({...identity,channel_id:'invalid'})});assert.equal(r.status,400);});

test('unknown payment status fails closed rather than inventing a label',async()=>{const db={prepare(){return {bind(){return {all:async()=>({results:[{id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',status:'requested',updated_at:1,message_id:'333333333333333333',payment_status:'unknown'}]})};}}}};assert.equal((await ticketQueue({db,m:'POST',readBody:async()=>identity})).status,409);});

test('assigned worker and exclusive mode are scoped to canonical mapping',async()=>{const db={prepare(sql){assert.match(sql,/o.assigned_to/);return {bind(){return {all:async()=>({results:[{id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',status:'claimed',payment_status:'unquoted',assigned_to:'444444444444444444',updated_at:1,message_id:'333333333333333333'}]})};}}}};const data=await (await ticketQueue({db,m:'POST',readBody:async()=>identity,exclusive:true})).json();assert.equal(data.random_assignment_exclusive,true);assert.equal(data.maintenance,false);assert.equal(data.orders[0].assigned_to,'444444444444444444');});

test('read-only canonical schedule is additive, scoped and rejects malformed plans',async()=>{
 const row={id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',status:'claimed',payment_status:'verified',assigned_to:'444444444444444444',updated_at:1,message_id:'333333333333333333'};
 let plan={priority:'urgent',due_at:1796457600};
 const db={prepare(sql){assert.match(sql,/LEFT JOIN order_plans plan ON plan\.order_id=o\.id/);assert.match(sql,/plan\.priority,plan\.due_at/);assert.match(sql,/q\.delivered_at IS NOT NULL/);return {bind(...args){assert.deepEqual(args,['1487728359482851348',identity.customer_id,identity.channel_id,identity.ticket_id]);return {all:async()=>({results:[{...row,...plan}]})};}}}};
 const call=()=>ticketQueue({db,m:'POST',readBody:async()=>identity,maintenance:true});
 let res=await call();assert.equal(res.status,200);let data=await res.json();assert.equal(data.orders[0].due_at,1796457600);assert.equal(data.orders[0].priority,'urgent');assert.equal(data.read_only,true);assert.equal(data.maintenance,true);
 plan={priority:null,due_at:null};data=await (await call()).json();assert.equal(data.orders[0].due_at,null);assert.equal(data.orders[0].priority,null);
 for(const malformed of [{priority:'invalid',due_at:1796457600},{priority:'normal',due_at:-1},{priority:null,due_at:1796457600},{priority:'high',due_at:null},{priority:'high',due_at:253402300800}]){
  plan=malformed;assert.equal((await call()).status,409);
 }
});
