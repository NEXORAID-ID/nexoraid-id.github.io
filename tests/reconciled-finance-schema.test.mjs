import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {pendingFinancialMigrations} from '../v4/scripts/financial-migration-gate.mjs';
test('reconciled finance and closure schema upgrades populated schema 15 through current catalog 18 to combined schema 25',async()=>{
 const active=new URL('../v4/migrations/',import.meta.url);
 const baseline=(await readdir(active)).filter(x=>x.endsWith('.sql')).sort();
 const staged=baseline.slice(18);
 assert.deepEqual(baseline.map(x=>Number(x.slice(0,4))),Array.from({length:25},(_,i)=>i+1));
 assert.deepEqual(pendingFinancialMigrations(baseline,baseline.slice(0,15)).map(x=>Number(x.slice(0,4))),[16,17,18,19,20,21,22,23,24,25]);
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('PRAGMA foreign_keys=ON');
  for(const n of baseline.slice(0,15))db.exec(await readFile(new URL(n,active),'utf8'));
  db.exec("INSERT INTO users(id,display_name,role,created_at) VALUES('c','Synthetic','customer',1); INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES('old-order','c','gta-heist',1,'Rp100.000',100000,'requested',1,1)");
  const before=db.prepare("SELECT * FROM orders WHERE id='old-order'").get();
  for(const n of baseline.slice(15,18))db.exec(await readFile(new URL(n,active),'utf8'));
  for(const n of staged.slice(0,-1))db.exec(await readFile(new URL(n,active),'utf8'));
  const schema24=db.prepare("SELECT type,name,sql FROM sqlite_master ORDER BY type,name").all();
  db.exec(await readFile(new URL(staged.at(-1),active),'utf8'));
  assert.deepEqual(db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name NOT IN ('customer_cart_drafts','sqlite_autoindex_customer_cart_drafts_1') ORDER BY type,name").all(),schema24);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM customer_cart_drafts').get().n,0);
  db.exec("INSERT INTO customer_cart_drafts VALUES('c','00000000-0000-4000-8000-000000000001','[]',1)");
  assert.throws(()=>db.exec("INSERT INTO customer_cart_drafts VALUES('missing','00000000-0000-4000-8000-000000000002','[]',1)"),/FOREIGN KEY/);
  assert.deepEqual(db.prepare("SELECT * FROM orders WHERE id='old-order'").get(),before);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  const names=new Set(db.prepare('SELECT name FROM sqlite_master').all().map(r=>r.name));
  for(const n of ['ticket_closure_fences','rental_capacity_required','variant_parent_guard','seller_order_fees','investor_post_policies','order_cost_basis','service_policies','order_policy_snapshots','cash_period_closes','payout_approvals','order_receipts','account_suspensions','suspension_revoke_sessions','suspended_session_insert','suspended_session_update'])assert.ok(names.has(n),n);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM account_suspensions').get().n,0);
  assert.throws(()=>db.exec("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES('rental','c','cherax-rental-standard',1,'Rp220.000',220000,'requested',2,2)"),/rental_stock_unavailable/);
 }finally{db.close();}
});
