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

test('canonical message status binds current proof to its audit revision without disclosing evidence',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,status TEXT,updated_at INTEGER,assigned_to TEXT);CREATE TABLE order_ticket_links(order_id TEXT,customer_id TEXT,guild_id TEXT,channel_id TEXT,ticket_id TEXT);CREATE TABLE web_ticket_outbox(order_id TEXT,channel_id TEXT,message_id TEXT,delivered_at INTEGER);CREATE TABLE order_finance(order_id TEXT,amount INTEGER,state TEXT);CREATE TABLE order_payment_totals(order_id TEXT,received INTEGER);CREATE TABLE order_plans(order_id TEXT,priority TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,target_id TEXT,action TEXT);CREATE TABLE payment_claims(order_id TEXT,reference TEXT);CREATE TABLE order_refunds(order_id TEXT);CREATE TABLE completed_refunds(order_id TEXT);CREATE TABLE receipt_refunds(order_id TEXT,kind TEXT);");
 const id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
 sql.prepare("INSERT INTO orders VALUES(?,?,'requested',1,NULL)").run(id,identity.customer_id);
 sql.prepare('INSERT INTO order_ticket_links VALUES(?,?,?,?,?)').run(id,identity.customer_id,'1487728359482851348',identity.channel_id,identity.ticket_id);
 sql.prepare('INSERT INTO web_ticket_outbox VALUES(?,?,?,1)').run(id,identity.channel_id,'333333333333333333');
 sql.prepare("INSERT INTO order_finance VALUES(?,150500,'quoted')").run(id);
 const db={prepare(q){return {bind(...args){return {all:async()=>({results:sql.prepare(q).all(...args)})}}}}};
 const read=async()=>{const r=await ticketQueue({db,m:'POST',readBody:async()=>identity});assert.equal(r.status,200);return (await r.json()).orders[0];};
 assert.equal((await read()).payment_claim_revision,null);
 sql.prepare("INSERT INTO payment_claims VALUES(?,'private proof reference')").run(id);
 sql.prepare("INSERT INTO audit_events VALUES(123,?,'payment:claim')").run(id);
 let row=await read();assert.equal(row.payment_claim_revision,123);assert.equal(row.payment_status,'reported');assert.doesNotMatch(JSON.stringify(row),/private proof reference/);
 sql.prepare("INSERT INTO audit_events VALUES(124,?,'payment:claim_rejected')").run(id);sql.prepare('DELETE FROM payment_claims WHERE order_id=?').run(id);
 assert.equal((await read()).payment_claim_revision,null);
 sql.prepare("INSERT INTO payment_claims VALUES(?,'private proof reference')").run(id);sql.prepare("INSERT INTO audit_events VALUES(125,?,'payment:claim')").run(id);
 assert.equal((await read()).payment_claim_revision,125);
 }finally{sql.close();}
});

test('v2 message snapshot is complete beyond 100, strips internal diagnostics, rejects overflow and conflicts',async()=>{const rows=Array.from({length:101},(_,i)=>({id:'aaaaaaaa-aaaa-4aaa-8aaa-'+String(i).padStart(12,'0'),message_id:String(100000000000000000n+BigInt(i)),status:'completed',payment_status:'verified',assigned_to:null,updated_at:1,duplicate_message:0,conflicting_channel:0}));let result=rows;const db={prepare(q){assert.match(q,/duplicate_message/);return{bind(){return{all:async()=>({results:result})}}}}};const call=(b=identity)=>ticketQueue({db,m:'POST',readBody:async()=>b});assert.equal((await call()).status,409);const v2={...identity,snapshot_version:2};let x=await(await call(v2)).json();assert.equal(x.snapshot_version,2);assert.equal(x.snapshot_count,101);assert.equal(x.orders.length,101);assert.equal(Object.hasOwn(x.orders[0],'duplicate_message'),false);result=[...rows.slice(0,-1),{...rows.at(-1),conflicting_channel:1}];assert.equal((await call(v2)).status,409);result=[...rows,...Array(400).fill(rows[0])];assert.equal((await call(v2)).status,409);assert.equal((await call({...identity,snapshot_version:3})).status,400);});
