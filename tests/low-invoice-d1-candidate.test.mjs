
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLowInvoiceD1Plan,schema30Fixture} from '../v4/candidates/low-invoice-d1-rehearsal.mjs';
function fixture(db){
 db.exec("INSERT INTO users(id,display_name,role,created_at) VALUES('owner','Owner fixture','customer',1),('customer','Customer fixture','customer',1),('worker','Worker fixture','worker',1)");
 db.exec("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at) VALUES('old','customer','optiwindows',1,'Fixture',150000,1,1),('low','customer','optiwindows',1,'Fixture',5000,1,1)");
 db.exec("UPDATE orders SET assigned_to='worker',status='claimed' WHERE id='old';INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES('old',150000,'other','owner',1)");
 db.exec("INSERT INTO order_receipts VALUES('receipt','old',150000,'fixture-bank-ref','owner',2);INSERT INTO order_cost_basis VALUES('old',1000,'fixture-cost','Actual fixture cost','owner',3)");
}
const schema=db=>db.prepare("SELECT type,name FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type,name").all();
const snapshots=db=>Object.fromEntries(db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({name})=>[name,db.prepare('SELECT * FROM "'+name+'" ORDER BY rowid').all()]));
test('FK-enabled candidate preserves populated finance dependencies and historical invoice',()=>{
 const db=schema30Fixture();try{
  fixture(db);
  const names=schema(db),before=snapshots(db),cash=db.prepare('SELECT * FROM cash_order_movements ORDER BY id').all();
  const plan=buildLowInvoiceD1Plan(db);
  assert.equal(plan.sql,readFileSync(new URL('../v4/migrations/0031_low_non_joki_invoice.sql',import.meta.url),'utf8'),'Committed migration must match deterministic generated plan');
  assert.ok(plan.tables.includes('order_receipts'));assert.ok(plan.tables.includes('receipt_refunds'));assert.ok(plan.tables.includes('order_cost_basis'));
  assert.doesNotMatch(plan.sql,/PRAGMA\s+(?:foreign_keys|defer_foreign_keys)\s*=/i);
  db.exec('BEGIN');try{db.exec(plan.sql);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
  assert.deepEqual(schema(db).filter(x=>x.name!=='low_invoice_schema_v31'),names);assert.equal(db.prepare('SELECT version FROM low_invoice_schema_v31').get().version,31);assert.deepEqual(snapshots(db),before);assert.deepEqual(db.prepare('SELECT * FROM cash_order_movements ORDER BY id').all(),cash);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys,1);
  db.exec("INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES('low',5000,'other','owner',3)");
  assert.throws(()=>db.exec("UPDATE order_finance SET amount=0 WHERE order_id='low'"),/CHECK constraint failed/);
  assert.throws(()=>db.exec("DELETE FROM order_receipts WHERE id='receipt'"),/cash_movement_immutable/);
  assert.throws(()=>db.exec("INSERT INTO order_receipts VALUES('orphan','missing',1,'orphan-ref','owner',4)"),/receipt_not_allowed|FOREIGN KEY/);
 }finally{db.close();}
});
test('candidate refuses dependency cycles, staging collisions and disabled FK enforcement',()=>{
 const db=schema30Fixture();try{
  db.exec('CREATE TABLE cycle_probe(id TEXT PRIMARY KEY,invoice TEXT REFERENCES order_finance(order_id),parent TEXT REFERENCES cycle_probe(id))');
  assert.throws(()=>buildLowInvoiceD1Plan(db),/Cyclic/);db.exec('DROP TABLE cycle_probe');
  db.exec('CREATE TABLE __low_invoice_guard(id INTEGER)');assert.throws(()=>buildLowInvoiceD1Plan(db),/collision/);db.exec('DROP TABLE __low_invoice_guard');
  db.exec('PRAGMA foreign_keys=OFF');assert.throws(()=>buildLowInvoiceD1Plan(db),/Foreign keys/);
 }finally{db.close();}
});
