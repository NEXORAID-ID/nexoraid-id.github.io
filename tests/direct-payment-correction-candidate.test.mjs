import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import worker from '../v4/worker.mjs';
import {dispatchAvailableOrder} from '../v4/worker-dispatch.mjs';
import {ticketLifecycle} from '../v4/ticket-lifecycle.mjs';
const origin='https://nexoraid.example',owner='111111111111111111',a='222222222222222222',b='333333333333333333',customer='444444444444444444',management='555555555555555555',guild='1487728359482851348';
const additional='996796760112513127',roleOwner='999999999999999998',recoveryBuyer='666666666666666667';
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC','base64'));
test('schema 28 records actual wrong transfers without enabling installment dispatch',async()=>{
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 const dir=new URL('../v4/migrations/',import.meta.url);for(const n of (await readdir(dir)).filter(x=>x.endsWith('.sql')).sort())sql.exec(await readFile(new URL(n,dir),'utf8'));
 const db={prepare(q){return {sql:q,args:[],bind(...args){this.args=args;return this;},async first(){return sql.prepare(q).get(...this.args)||null;},async all(){return {results:sql.prepare(q).all(...this.args)};},async run(){return {meta:{changes:Number(sql.prepare(q).run(...this.args).changes)}};}};},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const stmt of stmts)out.push(await stmt.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const time=Math.floor(Date.now()/1000),cookies={};
 try{
  for(const id of [owner,a,b,customer,management,additional,roleOwner,recoveryBuyer]){sql.prepare('INSERT INTO users VALUES(?,?,?,?)').run(id,id,[a,b].includes(id)?'worker':'customer',1);const token=crypto.randomUUID()+crypto.randomUUID();cookies[id]='nexo_session='+token;const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest,id,time+3600);}
  sql.prepare('INSERT INTO management_grants VALUES(?,?)').run(management,1);
  for(const id of [a,b])sql.prepare('INSERT INTO worker_presence VALUES(?,?,?)').run(id,1,time);
  let roleGranted=true;
  const env={DB:db,PUBLIC_ORIGIN:origin,OWNER_DISCORD_ID:owner,NEXORAID_BOT_API_KEY:'a'.repeat(64),DIRECT_CHECKOUT_ENABLED:'true',WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true',DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture',DISCORD_MEMBERSHIP_FETCH:async url=>{const id=url.split('/').at(-1);return Response.json({user:{id},roles:id===roleOwner&&roleGranted?['1488312583546212382','1511392414516903966']:[a,b].includes(id)?['1511392414516903966']:id===management?['1503411734885568653']:[]});}};
  const call=(actor,path,data,raw=false)=>worker.fetch(new Request(origin+'/api/'+path,{headers:{cookie:cookies[actor],origin,'content-type':raw?'image/png':'application/json'},...(data===undefined?{}:{method:'POST',body:raw?data:JSON.stringify(data)})}),env);
  const create=async(key,actor=customer)=>{const r=await call(actor,'orders',{service_id:'optiwindows',quantity:1,request_id:key});assert.equal(r.status,201);const {order}=await r.json();assert.equal(order.invoice_amount,150500);assert.equal(order.status,'requested');assert.equal(order.direct_checkout,1);assert.equal(order.service_fee,500);return order.id;};
  const id=await create('direct-correction-candidate-001');
  const ch='666666666666666666';
  sql.prepare('INSERT INTO order_ticket_links(order_id,customer_id,guild_id,channel_id,ticket_id,linked_at) VALUES(?,?,?,?,?,?)').run(id,customer,guild,ch,'0001',time);
  sql.prepare('UPDATE web_ticket_outbox SET channel_id=?,message_id=?,delivered_at=? WHERE order_id=?').run(ch,'777777777777777771',time,id);
  const proof=(oid,bytes,actor=customer)=>call(actor,'collaboration/orders/'+oid+'/attachment/payment',bytes,true);
  const verify=(oid,amount,reference,actor=owner)=>call(actor,'orders/'+oid+'/payment',{amount,reference});
  const totals=oid=>sql.prepare('SELECT * FROM order_payment_totals WHERE order_id=?').get(oid);
  const state=oid=>sql.prepare('SELECT state FROM order_finance WHERE order_id=?').get(oid).state;
  const dispatch=()=>dispatchAvailableOrder(db,{now:time,owner,verifyWorker:async()=>true});
  const red=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==','base64'));
  const green=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGNkaGBgYGBgYmBgYGBgAAAGKgCE5tEtPAAAAABJRU5ErkJggg==','base64'));
  assert.equal((await verify(id,149500,'without-proof')).status,409);
  assert.equal((await proof(id,png)).status,200);
  assert.equal((await verify(id,149500,'worker-forbidden',a)).status,404); // Exclusive dispatch hides unassigned orders from workers.
  assert.equal((await verify(id,149500,'management-forbidden',management)).status,403);
  assert.equal((await verify(id,149500,'proof:fake-reference')).status,400);
  assert.equal((await verify(id,149500,'actual-correction-first')).status,200);
  assert.equal(state(id),'quoted');assert.equal(totals(id).received,149500);
  assert.equal((await dispatch()).assigned,false);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM payment_claims WHERE order_id=?').get(id).n,0);
  assert.equal((await proof(id,png)).status,409);
  assert.equal((await verify(id,1000,'without-new-proof')).status,409);
  assert.equal((await proof(id,red)).status,200);
  assert.equal(sql.prepare('SELECT amount FROM payment_claims WHERE order_id=?').get(id).amount,1000);
  assert.equal((await verify(id,1000,'actual-correction-first')).status,409);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM payment_claims WHERE order_id=?').get(id).n,1);
  assert.equal((await verify(id,1200,'actual-correction-second',additional)).status,200);
  assert.equal(state(id),'paid');assert.equal(totals(id).received,150700);assert.equal(totals(id).invoice_amount,150500);
  assert.equal((await dispatch()).assigned,true);
  assert.equal((await call(owner,'workspace/orders/'+id+'/receipt-refund',{kind:'overpayment',amount:201,reference:'excess-too-high',confirmed:true})).status,409);
  assert.equal((await call(owner,'workspace/orders/'+id+'/receipt-refund',{kind:'overpayment',amount:200,reference:'excess-returned',confirmed:true})).status,200);
  assert.equal(totals(id).excess_returned,200);
  const id2=await create('direct-correction-candidate-002');
  assert.equal((await proof(id2,green)).status,200);
  assert.equal((await verify(id2,50000,'actual-correction-cancel')).status,200);
  assert.equal((await call(customer,'orders/'+id2+'/cancel',{})).status,409);
  assert.equal((await call(owner,'workspace/orders/'+id2+'/receipt-refund',{kind:'partial_cancel',amount:50000,reference:'return-cancel',confirmed:true})).status,200);
  assert.equal(sql.prepare('SELECT status FROM orders WHERE id=?').get(id2).status,'cancelled');
  assert.equal(totals(id2).partial_returned,50000);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM order_settlements WHERE order_id=?').get(id2).n,0);
  const response=await call(customer,'orders',{service_id:'digital-mlbb-fluorite',quantity:1,request_id:'preorder-payment-first-001'});
  assert.equal(response.status,201);const pre=(await response.json()).order;
  assert.equal(pre.invoice_amount,null);assert.equal(sql.prepare('SELECT assigned_to FROM orders WHERE id=?').get(pre.id).assigned_to,null);
  sql.prepare('INSERT INTO order_ticket_links VALUES(?,?,?,?,?,?)').run(pre.id,customer,guild,ch,'0001',time);
  sql.prepare('UPDATE web_ticket_outbox SET channel_id=?,message_id=?,delivered_at=? WHERE order_id=?').run(ch,'777777777777777772',time,pre.id);
  const paidDispatch=()=>dispatchAvailableOrder(db,{now:time,owner,verifyWorker:async()=>true,paymentFirst:true});
  assert.equal((await paidDispatch()).assigned,false);
  assert.equal((await call(management,'orders/'+pre.id+'/quote',{amount:14000,supplier_confirmed:true})).status,403);
  assert.equal((await call(owner,'orders/'+pre.id+'/quote',{amount:14000})).status,400);
  assert.equal((await call(owner,'orders/'+pre.id+'/quote',{amount:14000,supplier_confirmed:true})).status,200);
  const quoted=(await (await call(customer,'orders/'+pre.id)).json()).order;
  assert.equal(quoted.direct_checkout,1);assert.equal(quoted.invoice_amount,14500);
  assert.equal((await paidDispatch()).assigned,false);
  assert.equal((await proof(pre.id,png)).status,200);
  assert.equal((await verify(pre.id,14500,'supplier-payment-verified')).status,200);
  assert.equal((await paidDispatch()).assigned,true);
  assert.equal(sql.prepare('SELECT status FROM orders WHERE id=?').get(pre.id).status,'claimed');
  // Deterministically interleave real API requests immediately before the
  // receipt/rejection batch. The replacement claim must not be consumed.
  const race=await create('direct-correction-candidate-race');
  assert.equal((await proof(race,png)).status,200);
  const rejectRace=()=>call(owner,'workspace/orders/'+race+'/reject-receipt',{reason:'Recheck transfer evidence'});
  const originalBatch=db.batch;
  db.batch=async stmts=>{
   if(!stmts[0].sql.startsWith('INSERT INTO order_receipts'))return originalBatch(stmts);
   db.batch=originalBatch;
   assert.equal((await rejectRace()).status,200);
   assert.equal((await proof(race,green)).status,200);
   return originalBatch(stmts);
  };
  assert.equal((await verify(race,150500,'stale-owner-receipt')).status,409);
  assert.equal(totals(race).received,0);
  assert.equal(state(race),'quoted');
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM payment_claims WHERE order_id=?').get(race).n,1);
  db.batch=async stmts=>{
   if(!stmts[0].sql.startsWith('INSERT INTO rejected_payment_claims'))return originalBatch(stmts);
   db.batch=originalBatch;
   assert.equal((await rejectRace()).status,200);
   assert.equal((await proof(race,red)).status,200);
   return originalBatch(stmts);
  };
  assert.equal((await rejectRace()).status,409);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM payment_claims WHERE order_id=?').get(race).n,1);
  assert.equal((await verify(race,150500,'current-owner-receipt')).status,200);
  assert.equal(state(race),'paid');
  assert.equal(totals(race).received,150500);
  // A reviewed claim revision is Owner-only and cannot authorize a replacement
  // proof even when the same screenshot and amount are resubmitted.
  const reviewed=await create('reviewed-claim-revision-001');
  assert.equal((await proof(reviewed,png)).status,200);
  const revision=async()=> (await (await call(owner,'orders/'+reviewed)).json()).order.payment_claim_revision;
  const first=await revision();assert.ok(Number.isSafeInteger(first)&&first>0);
  assert.equal((await (await call(customer,'orders/'+reviewed)).json()).order.payment_claim_revision,undefined);
  assert.equal((await (await call(management,'orders/'+reviewed)).json()).order.payment_claim_revision,undefined);
  const rejectReviewed=rev=>call(owner,'workspace/orders/'+reviewed+'/reject-receipt',{reason:'Review transfer evidence',claim_revision:rev});
  const verifyReviewed=rev=>call(owner,'orders/'+reviewed+'/payment',{amount:150500,reference:'reviewed-claim-actual',claim_revision:rev});
  assert.equal((await rejectReviewed(first)).status,200);
  assert.equal((await proof(reviewed,png)).status,200);
  const second=await revision();assert.ok(second>first);
  assert.equal((await rejectReviewed(first)).status,409);
  assert.equal((await verifyReviewed(first)).status,409);
  assert.equal(totals(reviewed).received,0);
  assert.equal((await verifyReviewed(second)).status,200);
  assert.equal(totals(reviewed).received,150500);
  assert.equal((await verifyReviewed(second)).status,409);
  // Schema 37: actual API paths, synthetic accounts and no external transfer.
  // Original buyer has five checkout groups; use an independent buyer without relaxing quota.
  assert.equal((await call(customer,'orders',{service_id:'optiwindows',quantity:1,request_id:'v37-fixture-quota-check'})).status,429);
  const queued=await create('v37-paid-waiting-refund-001',recoveryBuyer);
  assert.equal((await proof(queued,png,recoveryBuyer)).status,200);
  assert.equal((await verify(queued,150500,'v37-fixture-paid')).status,200);
  assert.equal(sql.prepare('SELECT status FROM orders WHERE id=?').get(queued).status,'requested');
  assert.equal((await (await call(owner,'orders/'+queued)).json()).order.full_refund_ready,1);
  const refundBody={amount:150500,reference:'v37-fixture-refund'};
  assert.equal((await call(recoveryBuyer,'workspace/orders/'+queued+'/refund',refundBody)).status,403);
  assert.equal((await call(owner,'workspace/orders/'+queued+'/refund',{...refundBody,amount:150499})).status,400);
  assert.equal((await call(owner,'workspace/orders/'+queued+'/refund',refundBody)).status,200);
  assert.equal((await call(owner,'workspace/orders/'+queued+'/refund',refundBody)).status,409);
  assert.equal(sql.prepare('SELECT status FROM orders WHERE id=?').get(queued).status,'cancelled');
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM all_order_settlements WHERE order_id=?').get(queued).n,0);
  assert.equal(sql.prepare("SELECT COALESCE(SUM(delta),0) n FROM cash_movements WHERE reference IN ('v37-fixture-paid','v37-fixture-refund')").get().n,0);
  const replacement=await create('v37-proof-replacement-001',recoveryBuyer);
  for(let i=0;i<3;i++){assert.equal((await proof(replacement,png,recoveryBuyer)).status,200);assert.equal((await call(owner,'workspace/orders/'+replacement+'/reject-receipt',{reason:'Fixture proof rejected'})).status,200);}
  assert.equal((await proof(replacement,png,recoveryBuyer)).status,200);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM order_attachments WHERE order_id=?').get(replacement).n,4);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM rejected_payment_claims WHERE order_id=?').get(replacement).n,3);
  assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(),[]);


 }finally{sql.close();}
});
