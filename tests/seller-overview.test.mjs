import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {sellerOverview,sellerEnrollment,sellerReviewQueue} from '../v4/seller-overview.mjs';
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec('CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,service_id TEXT,status TEXT,created_at INTEGER); CREATE TABLE order_finance(order_id TEXT PRIMARY KEY,state TEXT,amount INTEGER);');
 const order=sql.prepare('INSERT INTO orders VALUES(?,?,?,?,?)'),finance=sql.prepare('INSERT INTO order_finance VALUES(?,?,?)');
 for(const row of [['a','s1','seller','cancelled',1],['b','s1','seller','completed',2],['c','s1','gta','requested',3],['d','s1','gta','completed',4],['e','s2','seller','completed',5]])order.run(...row);
 for(const row of [['b','paid',1500000],['c','quoted',90000],['d','paid',100000],['e','paid',999999]])finance.run(...row);
 const db={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)||null;}};}};}};
 return {sql,db};
}
test('seller sees only own invoices, verified totals and latest enrollment',async()=>{
 const {sql,db}=fixture();try{const a=await sellerOverview(db,{id:'s1',display_name:'Seller 1',role:'seller'});assert.deepEqual(JSON.parse(JSON.stringify(a)),{profile:{id:'s1',display_name:'Seller 1',role:'seller'},paid_invoices:2,verified_invoice_total:1600000,enrollment:{status:'completed',payment_state:'paid'}});const b=await sellerOverview(db,{id:'s2',role:'seller'});assert.equal(b.verified_invoice_total,999999);assert.equal(b.paid_invoices,1);}finally{sql.close();}
});
test('seller without orders receives zero and no enrollment',async()=>{
 const {sql,db}=fixture();try{const a=await sellerOverview(db,{id:'empty',role:'seller'});assert.equal(a.paid_invoices,0);assert.equal(a.verified_invoice_total,0);assert.equal(a.enrollment,null);}finally{sql.close();}
});
test('non-seller roles never query seller summary',async()=>{
 for(const role of ['customer','worker','management','owner'])assert.equal(await sellerOverview({prepare(){throw Error('unexpected DB access');}},{id:'s1',role}),null);
});

test('Join Seller review is scoped to Owner, reports latest order per account and paginates',async()=>{
 const {sql,db}=fixture();try{
  sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY,display_name TEXT,role TEXT);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);INSERT INTO users VALUES('s1','One','customer'),('s2','Two','seller');INSERT INTO account_suspensions VALUES('s2');");
  const db2={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)||null},async all(){return {results:sql.prepare(q).all(...args)}}}}}}};
  const self=await sellerEnrollment(db2,{id:'s1',role:'customer'});assert.equal(self.enrollment.order_id,'b');assert.equal(self.enrollment.payment_state,'paid');
  assert.equal((await sellerEnrollment(db2,{id:'s2',role:'seller'})).enrollment.order_id,'e');
  assert.equal((await sellerEnrollment(db2,{id:'empty',role:'customer'})).enrollment,null);
  for(const role of ['management','worker','owner'])assert.equal(await sellerEnrollment(db2,{id:'s1',role}),null);
  for(const role of ['management','worker','customer','seller'])assert.equal(await sellerReviewQueue(db2,{id:'s1',role}),null);
  const owner={id:'admin',role:'owner'},first=await sellerReviewQueue(db2,owner);
  assert.deepEqual(first.items.map(x=>[x.user_id,x.order_id,x.role,x.suspended]),[['s1','b','customer',0],['s2','e','seller',1]]);
  assert.equal(first.next,null);assert.deepEqual((await sellerReviewQueue(db2,owner,'s1')).items.map(x=>x.user_id),['s2']);
  for(let i=0;i<51;i++){
   const id='u'+String(i).padStart(3,'0');sql.prepare('INSERT INTO users VALUES(?,?,?)').run(id,id,'customer');sql.prepare("INSERT INTO orders VALUES(?,?,'seller','requested',1)").run('order-'+id,id);
  }
  const page=await sellerReviewQueue(db2,owner);assert.equal(page.items.length,50);assert.equal(page.next,page.items[49].user_id);
  const rest=await sellerReviewQueue(db2,owner,page.next);assert.equal(rest.items.length,3);assert.equal(rest.next,null);
  assert.equal(new Set([...page.items,...rest.items].map(x=>x.user_id)).size,53);
 }finally{sql.close();}
});
