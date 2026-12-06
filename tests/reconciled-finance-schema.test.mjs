import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {pendingFinancialMigrations} from '../v4/scripts/financial-migration-gate.mjs';
test('reconciled finance and closure schema upgrades populated schema 15 through current catalog 18 to combined schema 28',async()=>{
 const active=new URL('../v4/migrations/',import.meta.url);
 const all=(await readdir(active)).filter(x=>x.endsWith('.sql')).sort(),baseline=all.slice(0,28);
 const staged=baseline.slice(18);
 assert.deepEqual(baseline.map(x=>Number(x.slice(0,4))),Array.from({length:28},(_,i)=>i+1));
 assert.deepEqual(pendingFinancialMigrations(baseline,baseline.slice(0,15)).map(x=>Number(x.slice(0,4))),[16,17,18,19,20,21,22,23,24,25,26,27,28]);
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('PRAGMA foreign_keys=ON');
  for(const n of baseline.slice(0,15))db.exec(await readFile(new URL(n,active),'utf8'));
  db.exec("INSERT INTO users(id,display_name,role,created_at) VALUES('c','Synthetic','customer',1); INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES('old-order','c','gta-heist',1,'Rp100.000',100000,'requested',1,1)");
  const before=db.prepare("SELECT * FROM orders WHERE id='old-order'").get();
  for(const n of baseline.slice(15,18))db.exec(await readFile(new URL(n,active),'utf8'));
  for(const n of staged.slice(0,-3))db.exec(await readFile(new URL(n,active),'utf8'));
  const schema25=db.prepare('SELECT type,name,sql FROM sqlite_master ORDER BY type,name').all();
  db.exec(await readFile(new URL(staged.at(-3),active),'utf8'));
  assert.deepEqual(db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name NOT IN ('customer_cart_drafts','sqlite_autoindex_customer_cart_drafts_1') ORDER BY type,name").all(),schema25);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM customer_cart_drafts').get().n,0);
  db.exec(await readFile(new URL(staged.at(-2),active),'utf8'));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM order_worker_handoffs').get().n,0);
  db.exec(await readFile(new URL(staged.at(-1),active),'utf8'));
  assert.deepEqual(db.prepare("SELECT * FROM orders WHERE id='old-order'").get(),before);
  const priorOrder=db.prepare("SELECT * FROM orders WHERE id='old-order'").get();
  db.exec(await readFile(new URL(all.at(-1),active),'utf8'));
  assert.deepEqual(db.prepare("SELECT * FROM orders WHERE id='old-order'").get(),priorOrder);
  for(const table of ["seller_rate_versions","seller_program_versions","seller_sale_attributions","seller_commission_reviews","seller_earning_entries","seller_payout_intents","seller_payout_decisions","seller_payout_consumed","seller_payout_receipts"])assert.equal(db.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name='seller_payout_transfers'").get().n,0);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  // Demonstrate enforcement, not only an empty integrity report.
  assert.throws(()=>db.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES('orphan','missing-user','gta-heist',1,'Rp100.000',100000,'requested',1,1)").run(),/FOREIGN KEY constraint failed/i);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM orders WHERE id='orphan'").get().n,0);
  assert.ok(db.prepare("PRAGMA index_list('order_worker_handoffs')").all().some(x=>x.name==='order_handoff_latest'));
  assert.deepEqual(db.prepare("PRAGMA index_info('order_handoff_latest')").all().map(x=>x.name),['order_id','id']);

  const names=new Set(db.prepare('SELECT name FROM sqlite_master').all().map(r=>r.name));
  for(const n of ['ticket_closure_fences','rental_capacity_required','variant_parent_guard','seller_order_fees','investor_post_policies','order_cost_basis','service_policies','order_policy_snapshots','cash_period_closes','payout_approvals','order_receipts','account_suspensions','suspension_revoke_sessions','suspended_session_insert','suspended_session_update'])assert.ok(names.has(n),n);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM account_suspensions').get().n,0);
  assert.throws(()=>db.exec("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES('rental','c','cherax-rental-standard',1,'Rp220.000',220000,'requested',2,2)"),/rental_stock_unavailable/);
 }finally{db.close();}
});
