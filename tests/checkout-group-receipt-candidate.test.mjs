import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import {createCheckout} from '../v4/customer.mjs';
const owner='111111111111111111',buyer='222222222222222222',outsider='333333333333333333';
const dir=new URL('../v4/migrations/',import.meta.url);
async function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const n of (await readdir(dir)).filter(x=>x.endsWith('.sql')).sort())sql.exec(await readFile(new URL(n,dir),'utf8'));
 sql.exec(await readFile(new URL('../v4/candidates/checkout-group-receipt.sql',import.meta.url),'utf8'));
 for(const id of [owner,buyer,outsider])sql.prepare('INSERT INTO users VALUES(?,?,?,?)').run(id,id,'customer',1);
 const db={prepare(q){return {args:[],bind(...args){this.args=args;return this;},async first(){return sql.prepare(q).get(...this.args)||null;},async all(){return {results:sql.prepare(q).all(...this.args)};},async run(){return {meta:{changes:Number(sql.prepare(q).run(...this.args).changes)}};}};},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const stmt of stmts)out.push(await stmt.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const response=await createCheckout({env:{DB:db,DIRECT_CHECKOUT_ENABLED:'true',OWNER_DISCORD_ID:owner},user:{id:buyer},items:[{service_id:'optiwindows',quantity:1},{service_id:'gta-heist-login-1',quantity:1}],key:'candidate-group-checkout-001'});
 assert.equal(response.status,201);const group=await response.json(),t=Math.floor(Date.now()/1000);
 assert.equal(group.orders.length,2);assert.equal(group.checkout_pricing.total,153000);
 const proof=o=>{sql.prepare('INSERT INTO order_attachments VALUES(?,?,?,?,?,?,?)').run(crypto.randomUUID(),o.id,buyer,'payment','image/png',Buffer.alloc(32),t);sql.prepare('INSERT INTO payment_claims VALUES(?,?,?,?,?)').run(o.id,buyer,'checkout-proof:'+group.checkout_id,o.invoice_amount,t);};
 const receive=(amount=group.checkout_pricing.total,actor=owner,reference='bank-transfer-group-001')=>sql.prepare('INSERT INTO checkout_group_receipts VALUES(?,?,?,?,?)').run(group.checkout_id,amount,reference,actor,t);
 const count=table=>sql.prepare('SELECT COUNT(*) n FROM '+table).get().n;
 return {sql,group,t,proof,receive,count};
}
test('group payment is exact, proof-backed and quoted-owner-only with one bank movement',async()=>{
 const f=await fixture();try{
  const {sql,group,proof,receive,count}=f;
  assert.throws(()=>receive(),/group_payment_not_eligible/);
  proof(group.orders[0]);assert.throws(()=>receive(),/group_payment_not_eligible/);
  proof(group.orders[1]);assert.throws(()=>receive(152999),/group_payment_not_eligible/);
  assert.throws(()=>receive(153001),/group_payment_not_eligible/);
  assert.throws(()=>receive(153000,outsider),/group_payment_not_eligible/);
  assert.throws(()=>sql.prepare('INSERT INTO order_receipts VALUES(?,?,?,?,?,?)').run(crypto.randomUUID(),group.orders[0].id,group.orders[0].invoice_amount,'single-receipt-test',owner,f.t),/group_allocation_required/);
  assert.equal(count('order_receipts'),0);receive();
  assert.equal(count('checkout_group_receipts'),1);assert.equal(count('order_receipts'),2);assert.equal(count('payment_claims'),0);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM order_finance WHERE state='paid'").get().n,2);
  const cash=sql.prepare("SELECT delta,reference FROM cash_movements WHERE kind='payment'").all();
  assert.equal(cash.length,1);assert.equal(cash[0].delta,153000);assert.equal(cash[0].reference,'bank-transfer-group-001');
  assert.equal(sql.prepare('SELECT SUM(received) n FROM order_payment_totals').get().n,153000);
  assert.throws(()=>receive(),/cash_reference_conflict|UNIQUE|group_payment_not_eligible/);
  assert.throws(()=>sql.exec('DELETE FROM checkout_group_receipts'),/cash_movement_immutable/);
  assert.equal(count('checkout_group_receipts'),1);
 }finally{f.sql.close();}
});
test('failed allocation rolls back all group financial changes',async()=>{
 const f=await fixture();try{
  for(const o of f.group.orders)f.proof(o);
  f.sql.exec("CREATE TRIGGER fixture_abort_second BEFORE INSERT ON order_receipts WHEN (SELECT COUNT(*) FROM order_receipts)>0 BEGIN SELECT RAISE(ABORT,'fixture_allocation_failure'); END;");
  assert.throws(()=>f.receive(),/fixture_allocation_failure/);
  assert.equal(f.count('checkout_group_receipts'),0);assert.equal(f.count('order_receipts'),0);assert.equal(f.count('payment_claims'),2);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM order_finance WHERE state='paid'").get().n,0);
  assert.equal(f.count('cash_movements'),0);
 }finally{f.sql.close();}
});
