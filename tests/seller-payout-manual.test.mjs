import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {sellerFinancialReconciliation} from '../v4/seller-financial-reconciliation.mjs';
import {sellerLedger,sellerLedgerDisplayState} from '../v4/seller-ledger.mjs';
import {sellerManualPayout,sellerManualPayoutReady} from '../v4/seller-payout-manual.mjs';
import {manualPayoutHistoryLabel} from '../v4/portal-seller-payout.mjs';
const owner='111111111111111111',seller='222222222222222222',buyer='333333333333333333',worker='444444444444444444';
const id='11111111-1111-4111-8111-111111111111',intent='22222222-2222-4222-8222-222222222222';
const path='/api/team/seller-payout-receipts',body={intent_id:intent,amount:5000,reference:'fixture-external-payout',transferred_at:10,confirmed_external_transfer:true};
function fixture(latest=false,excess=0){
 const s=new DatabaseSync(':memory:');s.exec('PRAGMA foreign_keys=ON');
 const dir=new URL('../v4/migrations/',import.meta.url);for(const name of readdirSync(dir).filter(n=>n.endsWith('.sql')&&(latest||Number(n.slice(0,4))<=33)).sort())s.exec(readFileSync(new URL(name,dir),'utf8'));

 for(const [uid,role] of [[owner,'customer'],[seller,'seller'],[buyer,'customer'],[worker,'worker']])s.prepare('INSERT INTO users VALUES(?,?,?,1)').run(uid,role,role);
 s.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES(?,?,'optiwindows',1,'Rp100000',100000,'requested',1,1)").run(id,buyer);
 s.prepare("INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES(?,100000,'other',?,1)").run(id,owner);
 s.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(?,'invoice:direct_checkout',?,1)").run(owner,id);
 s.prepare("INSERT INTO seller_sale_attributions(order_id,seller_id,service_id,base_amount,rate_bps,rate_revision,program_revision,actor_id,reference,created_at) VALUES(?,?,'optiwindows',100000,500,0,0,?,'fixture attribution',2)").run(id,seller,owner);
 s.prepare("INSERT INTO order_attachments VALUES('fixture-proof',?,?,'payment','image/png',?,3)").run(id,buyer,Buffer.alloc(16));
 s.prepare("INSERT INTO payment_claims VALUES(?,?,?,100000,3)").run(id,buyer,'proof:'+'a'.repeat(64));
 s.prepare("INSERT INTO order_receipts VALUES('fixture-receipt',?,?,'fixture-customer-payment',?,4)").run(id,100000+excess,owner);
 if(excess)s.prepare("INSERT INTO receipt_refunds VALUES('fixture-excess',?,'overpayment',?,'fixture-excess-returned',?,4)").run(id,excess,owner);
 s.prepare("UPDATE orders SET assigned_to=? WHERE id=?").run(worker,id);
 s.prepare("INSERT INTO order_work VALUES(?,?,'synthetic completion evidence',5)").run(id,worker);
 s.prepare("UPDATE orders SET status='completed',updated_at=6 WHERE id=?").run(id);
 s.prepare("INSERT INTO seller_commission_reviews VALUES(?,?,100000,500,5000,?,'fixture review',7)").run(id,seller,owner);
 s.prepare("INSERT INTO seller_earning_entries VALUES(?,?,5000,?,'fixture earning',8)").run(id,seller,owner);
 s.prepare("INSERT INTO seller_payout_intents VALUES(?,?,?,5000,9)").run(intent,id,seller);
 s.prepare("INSERT INTO seller_payout_decisions VALUES(?,'approved',?,'fixture approved',10)").run(intent,owner);
 const db={prepare(q){let args=[];return {bind(...v){args=v;return this},async first(){return s.prepare(q).get(...args)||null},async all(){return {results:s.prepare(q).all(...args)}},async run(){return {meta:{changes:Number(s.prepare(q).run(...args).changes)}}}}},async batch(stmts){s.exec('BEGIN');try{const out=[];for(const x of stmts)out.push(await x.run());s.exec('COMMIT');return out}catch(e){s.exec('ROLLBACK');throw e}}};
 const env={DB:db,SELLER_MANUAL_PAYOUT_ENABLED:'true',SELLER_RATE_CANDIDATE_ENABLED:'true',SELLER_PROGRAM_CANDIDATE_ENABLED:'true',SELLER_ATTRIBUTION_CANDIDATE_ENABLED:'true',SELLER_COMMISSION_REVIEW_CANDIDATE_ENABLED:'true',SELLER_LEDGER_CANDIDATE_ENABLED:'true'};
 const call=(b=body,opts={})=>sellerManualPayout({p:path,m:'POST',url:new URL('https://fixture.invalid'+path),user:{id:owner,role:'owner'},env,readBody:async()=>b,time:20,...opts});
 return {s,db,env,call};
}
test('manual external payout requires Owner attestation, exact amount, approval and immutable one-time receipt',async()=>{
 const f=fixture();try{
  assert.equal(await sellerManualPayoutReady(f.db),true);
  assert.equal((await f.call(body,{user:{id:seller,role:'seller'}})).status,403);
  assert.equal((await f.call({...body,confirmed_external_transfer:false})).status,400);
  assert.equal((await f.call({...body,amount:4999})).status,409);
  assert.equal((await f.call({...body,transferred_at:9})).status,409);
  assert.equal((await f.call({...body,transferred_at:21})).status,400);
  assert.equal((await f.call({...body,reference:'fixture-customer-payment'})).status,409);
  assert.equal((await f.call(body,{env:{...f.env,SELLER_TRANSFER_SIMULATION_ENABLED:'true'}})).status,503);
  assert.equal((await f.call(body,{env:{...f.env,SELLER_MANUAL_PAYOUT_ENABLED:'false'}})).status,503);
  const before=f.s.prepare('SELECT SUM(delta) n FROM cash_movements').get().n;
  const response=await f.call();assert.equal(response.status,200);assert.equal((await response.json()).bank_transfer_enabled,false);
  const replay=await f.call();assert.equal(replay.status,200);assert.equal((await replay.json()).replayed,true);
  assert.equal((await f.call({...body,amount:5001})).status,409);
  assert.equal((await f.call({...body,reference:'other-reference'})).status,409);
  assert.equal((await f.call({...body,transferred_at:11})).status,409);
  assert.equal(f.s.prepare('SELECT SUM(delta) n FROM cash_movements').get().n,before-5000);
  assert.equal(f.s.prepare('SELECT amount FROM seller_payout_consumed').get().amount,5000);
  assert.equal(f.s.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='seller:payout_external_recorded'").get().n,1);
  assert.throws(()=>f.s.exec('UPDATE seller_payout_receipts SET amount=1'),/seller_payout_immutable/);
  assert.throws(()=>f.s.exec('DELETE FROM seller_payout_receipts'),/seller_payout_immutable/);
  f.s.prepare("INSERT INTO completed_refunds VALUES('fixture-refund',?,1000,'fixture-refund-reference','synthetic completed refund',?,21)").run(id,owner);
  assert.equal(f.s.prepare('SELECT overpaid_amount FROM seller_manual_payout_history').get().overpaid_amount,50);
  assert.equal(f.s.prepare('SELECT payable_amount FROM seller_payout_balance').get().payable_amount,0);
  const report=await sellerFinancialReconciliation(f.db,{start:0,end:100},'manual');assert.equal(report.seller_payout_external,5000);assert.equal(report.seller_payout_simulated,0);assert.equal(report.current_transfer_reconciliation_exposure,50);assert.equal(report.current_held_journal,0);assert.equal(report.current_unpaid_eligible_journal,0);
  const ledger=await sellerLedger({p:'/api/team/seller-ledger',m:'GET',url:new URL('https://fixture.invalid/api/team/seller-ledger?seller_id='+seller),user:{id:owner,role:'owner'},env:f.env});assert.equal(ledger.status,200);const view=await ledger.json();assert.equal(view.ledger.held_unpaid,0);assert.equal(view.ledger.net_payable,0);assert.equal(view.ledger.net_consumed_entitlement,4950);assert.equal(view.ledger.simulated_paid_held,0);assert.equal(view.ledger.consumed_journal_held,5000);assert.equal(view.items[0].display_state,'manual_paid_adjusted');assert.equal(report.investor_distribution_authorized,false);
 }finally{f.s.close()}
});
test('refund before external recording invalidates stale approved amount; simulated mode cannot mix',async()=>{
 const f=fixture();try{
  f.s.prepare("INSERT INTO completed_refunds VALUES('fixture-refund',?,1000,'fixture-refund-reference','synthetic completed refund',?,11)").run(id,owner);
  assert.equal((await f.call()).status,409);
  const report=await sellerFinancialReconciliation(f.db,{start:0,end:100},'manual');assert.equal(report.current_unpaid_eligible_journal,4950);assert.equal(report.current_available_payable,4950);assert.equal(report.current_held_journal,0);
  assert.equal(f.s.prepare('SELECT COUNT(*) n FROM seller_payout_receipts').get().n,0);
  f.s.exec("CREATE TABLE seller_payout_transfers(dummy INTEGER)");
  assert.equal(await sellerManualPayoutReady(f.db),false);
  assert.equal((await f.call()).status,503);
 }finally{f.s.close()}
});

test('opposite payout schema fails before changing any schema object or cash view, both directions',()=>{
 for(const [first,second] of [['seller-payout-manual','seller-payout-transfer'],['seller-payout-transfer','seller-payout-manual']]){
  const db=new DatabaseSync(':memory:');try{
   const dir=new URL('../v4/migrations/',import.meta.url);for(const name of readdirSync(dir).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,4))<=28).sort())db.exec(readFileSync(new URL(name,dir),'utf8'));
   for(const file of ['seller-rates','seller-program','seller-attribution','seller-commission-review','seller-ledger',first])db.exec(readFileSync(new URL('../v4/candidates/'+file+'.sql',import.meta.url),'utf8'));
   const snapshot=()=>db.prepare("SELECT type,name,sql FROM sqlite_master ORDER BY type,name").all();const before=snapshot();
   assert.throws(()=>db.exec(readFileSync(new URL('../v4/candidates/'+second+'.sql',import.meta.url),'utf8')),/seller_payout_consumed_guard.*already exists/);
   assert.deepEqual(snapshot(),before);
  }finally{db.close()}
 }
});

test('seller ledger distinguishes current liability, zero entitlement, refund reapproval and consumed payouts',()=>{
 const row={facts_valid:1,consumed:0,payable_amount:4950,net_commission:4950,amount:5000,current_reserved:0,intent_id:intent,intent_amount:5000,intent_state:'approved'};
 const mode={manual:true};assert.equal(sellerLedgerDisplayState(row,mode),'refund_reapproval');
 assert.equal(sellerLedgerDisplayState({...row,intent_state:'rejected'},mode),'rejected');
 assert.equal(sellerLedgerDisplayState({...row,current_reserved:1,intent_amount:4950,intent_state:'pending'},mode),'pending');
 assert.equal(sellerLedgerDisplayState({...row,payable_amount:0,net_commission:0},mode),'zero_entitlement');
 assert.equal(sellerLedgerDisplayState({...row,facts_valid:0,payable_amount:0},mode),'held_unpaid');
 assert.equal(sellerLedgerDisplayState({...row,consumed:1,consumed_amount:5000,payable_amount:0},mode),'manual_paid_adjusted');
 assert.equal(sellerLedgerDisplayState({...row,consumed:1,consumed_amount:4950,payable_amount:0},mode),'manual_paid');
 for(const invalid of [{facts_valid:0},{net_commission:5000},{net_commission:null},{net_commission:-1},{consumed_amount:0},{consumed_amount:-1}])assert.equal(sellerLedgerDisplayState({...row,consumed:1,consumed_amount:4950,payable_amount:0,...invalid},mode),'consumed_review');
 assert.equal(sellerLedgerDisplayState({...row,consumed:1,payable_amount:0},mode),'consumed_review');
 assert.equal(sellerLedgerDisplayState({...row,consumed:1,payable_amount:0},{manual:false}),'consumed_review');
});
test('full refund does not mislabel zero seller entitlement as held',async()=>{
 const f=fixture();try{
  const get=async()=>await (await sellerLedger({p:'/api/team/seller-ledger',m:'GET',url:new URL('https://fixture.invalid/api/team/seller-ledger?seller_id='+seller),user:{id:owner,role:'owner'},env:f.env})).json();
  const before=await get();assert.equal(before.items[0].display_state,'approved');assert.equal(before.items[0].facts_valid,1);
  f.s.prepare("INSERT INTO completed_refunds VALUES('fixture-refund',?,100000,'fixture-full-refund','synthetic completed refund',?,21)").run(id,owner);
  const after=await get();assert.equal(after.items[0].payable_amount,0);assert.equal(after.items[0].display_state,'zero_entitlement');assert.equal(after.ledger.net_held_unpaid,0);
 }finally{f.s.close()}
});

test('refund before reduced reapproved payout does not create a false reconciliation exposure',async()=>{
 const f=fixture();try{
  f.s.prepare("INSERT INTO completed_refunds VALUES('fixture-refund',?,1000,'fixture-refund-reference','synthetic completed refund',?,11)").run(id,owner);
  const replacement='33333333-3333-4333-8333-333333333333';
  f.s.prepare('INSERT INTO seller_payout_intents VALUES(?,?,?,4950,12)').run(replacement,id,seller);
  f.s.prepare("INSERT INTO seller_payout_decisions VALUES(?,'approved',?,'fixture reduced approval',13)").run(replacement,owner);
  assert.equal((await f.call({...body,intent_id:replacement,amount:4950,transferred_at:14})).status,200);
  const history=f.s.prepare('SELECT reconciliation_required,overpaid_amount FROM seller_manual_payout_history').get();
  assert.equal(history.reconciliation_required,0);assert.equal(history.overpaid_amount,0);
  const report=await sellerFinancialReconciliation(f.db,{start:0,end:100},'manual');
  assert.equal(report.current_transfer_review_count,0);assert.equal(report.current_transfer_reconciliation_exposure,0);
  f.s.prepare("INSERT INTO completed_refunds VALUES('fixture-later-refund',?,1000,'fixture-later-refund-reference','synthetic later refund',?,21)").run(id,owner);
  const later=f.s.prepare('SELECT reconciliation_required,overpaid_amount FROM seller_manual_payout_history').get();
  assert.equal(later.reconciliation_required,1);assert.equal(later.overpaid_amount,50);
 }finally{f.s.close()}
});

test('manual receipt history distinguishes cleared payouts and invalid facts from known excess',async()=>{
 const f=fixture();try{
  assert.equal((await f.call()).status,200);
  const get=async()=>{const r=await f.call(undefined,{m:'GET',url:new URL('https://fixture.invalid'+path+'?seller_id='+seller)});assert.equal(r.status,200);return r.json();};
  const before=await get();assert.equal(before.summary.reconciliation_count,0);assert.equal(manualPayoutHistoryLabel(before.items[0],String),'Tercatat');
  f.s.prepare("INSERT INTO completed_refunds VALUES('fixture-refund',?,1000,'fixture-refund-reference','synthetic completed refund',?,21)").run(id,owner);
  const after=await get();assert.equal(after.summary.reconciliation_count,1);assert.equal(after.summary.reconciliation_exposure,50);assert.match(manualPayoutHistoryLabel(after.items[0],String),/50 — perlu rekonsiliasi/);
  assert.equal(manualPayoutHistoryLabel({reconciliation_required:1,overpaid_amount:0},String),'Perlu review fakta payout');
  assert.equal(manualPayoutHistoryLabel({},String),'Perlu review fakta payout');
 }finally{f.s.close()}
});


test('proposed migration 0029 matches the six reviewed SQL components exactly and contains no simulation',()=>{
 const dir=new URL('../v4/candidates/',import.meta.url),names=["seller-rates","seller-program","seller-attribution","seller-commission-review","seller-ledger","seller-payout-manual"];
 const header="-- Proposed migration 0029: Seller finance with manual external receipt mode.\n-- NOT in v4/migrations: no production execution until schema-28 target receipt,\n-- backup/upgrade and cutover gates have been reconciled. No simulation tables.\n-- Preserve original investor hold; do not authorize distribution from this bundle.\n";
 const expected=header+names.map(n=>'\n-- BEGIN '+n+'.sql\n'+readFileSync(new URL(n+'.sql',dir),'utf8').trimEnd()+'\n-- END '+n+'.sql\n').join('');
 const bundle=readFileSync(new URL('0029_seller_finance.sql',dir),'utf8');assert.equal(bundle,expected);const official=readFileSync(new URL('../v4/migrations/0029_seller_finance.sql',import.meta.url),'utf8');assert.equal(official.slice(official.indexOf('-- BEGIN seller-rates.sql')),bundle.slice(bundle.indexOf('-- BEGIN seller-rates.sql')));assert.ok(!/CREATE TABLE seller_payout_transfers\b/.test(official));
});

test('schema 34 partial refund cancels all Seller commission before or after payout, without rewriting receipt',async()=>{
 for(const paid of [false,true]){
  const f=fixture(true);try{
   if(paid)assert.equal((await f.call()).status,200);
   f.s.prepare("INSERT INTO completed_refunds VALUES('first-refund',?,1,'fixture-first-refund','synthetic refund',?,21)").run(id,owner);
   f.s.prepare("INSERT INTO completed_refunds VALUES('second-refund',?,2,'fixture-second-refund','synthetic refund',?,22)").run(id,owner);
   const e=f.s.prepare('SELECT net_commission,payable_amount,refund_reduction FROM seller_payout_balance').get();
   assert.deepEqual({...e},{net_commission:0,payable_amount:0,refund_reduction:5000});
   assert.equal(f.s.prepare('SELECT SUM(reduction) n FROM seller_refund_adjustments').get().n,5000);
   const replay=await f.call();assert.equal(replay.status,paid?200:409);if(paid)assert.equal((await replay.json()).replayed,true);
   assert.equal((await f.call({...body,amount:body.amount+1})).status,409);
   if(paid)assert.equal(f.s.prepare('SELECT overpaid_amount FROM seller_manual_payout_history').get().overpaid_amount,5000);
   else assert.equal(f.s.prepare('SELECT COUNT(*) n FROM seller_payout_receipts').get().n,0);
   assert.equal(f.s.prepare('SELECT amount FROM seller_earning_entries').get().amount,5000);
  }finally{f.s.close()}
 }
});

test('manual payout history orders by actual transfer date and cursor is seller-scoped',async()=>{
 const f=fixture();try{
  assert.equal((await f.call()).status,200);
  const get=async(after='')=>f.call(undefined,{m:'GET',url:new URL('https://fixture.invalid'+path+'?seller_id='+seller+(after?'&after='+after:''))});
  const d=await(await get()).json();assert.equal(d.items[0].intent_id,intent);assert.equal(d.next,null);
  const next=await(await get(intent)).json();assert.deepEqual(next.items,[]);
  const bad=await(await get('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')).json();assert.deepEqual(bad.items,[]);
 }finally{f.s.close();}
});

test('WEB-199 corrected overpayment remains settled revenue, not principal refund, with real schema 37',async()=>{
 const f=fixture(true,200);try{
  const get=async(query='seller_id='+seller)=>sellerLedger({p:'/api/team/seller-ledger',m:'GET',url:new URL('https://fixture.invalid/api/team/seller-ledger?'+query),user:{id:owner,role:'owner'},env:f.env});
  const result=await get();assert.equal(result.status,200);const view=await result.json();
  assert.equal(view.sales.completed_paid_orders,1);assert.equal(view.sales.completed_paid_base,100000);assert.equal(view.sales.refund_review_orders,0);
  assert.equal(view.items[0].payable_amount,5000);assert.equal(view.items[0].display_state,'approved');
  const {sellerCommissionReview}=await import('../v4/seller-commission-review.mjs');
  const review=async(query='order_id='+id)=>sellerCommissionReview({p:'/api/team/seller-commission-review',m:'GET',url:new URL('https://fixture.invalid/api/team/seller-commission-review?'+query),user:{id:owner,role:'owner'},env:f.env});
  const r=await(await review()).json();assert.equal(r.item.refund_review,0);assert.equal(r.item.overpayment_corrected,1);assert.equal(r.item.review_state,'reviewed_not_payable');
  for(const q of ['seller_id='+seller+'&seller_id='+buyer,'seller_id='+seller+'&after='+id+'&after='+id])assert.equal((await get(q)).status,400);
  assert.equal((await review('order_id='+id+'&order_id='+id)).status,400);
  const payout=await f.call(body,{m:'GET',url:new URL('https://fixture.invalid'+path+'?seller_id='+seller+'&after='+intent+'&after='+intent)});assert.equal(payout.status,400);
  f.s.prepare("INSERT INTO completed_refunds VALUES('fixture-principal-refund',?,1000,'fixture-principal-reference','synthetic completed refund',?,21)").run(id,owner);
  const refunded=await(await get()).json();assert.equal(refunded.sales.completed_paid_orders,0);assert.equal(refunded.sales.refund_review_orders,1);assert.equal(refunded.items[0].payable_amount,0);
  assert.equal(f.s.prepare("SELECT amount FROM seller_earning_entries WHERE order_id=?").get(id).amount,5000);
  assert.equal(f.s.prepare('SELECT COUNT(*) n FROM seller_payout_receipts').get().n,0);
 }finally{f.s.close();}
});
