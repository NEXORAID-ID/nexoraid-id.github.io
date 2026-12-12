import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {sellerOverview,sellerEnrollment,sellerReviewQueue,approveSellerEnrollment} from '../v4/seller-overview.mjs';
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

test('seller approval binds latest completed paid enrollment, denies refund/suspended/management and revokes only target sessions',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT);CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,service_id TEXT,status TEXT,created_at INTEGER,assigned_to TEXT);CREATE TABLE order_finance(order_id TEXT PRIMARY KEY,state TEXT);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE completed_refunds(order_id TEXT);CREATE TABLE order_refunds(order_id TEXT);CREATE TABLE receipt_refunds(order_id TEXT,kind TEXT);CREATE TABLE audit_events(actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE sessions(user_id TEXT);INSERT INTO users VALUES('seller','customer'),('other','customer');INSERT INTO orders VALUES('old','seller','seller','completed',1,NULL),('latest','seller','seller','completed',2,NULL),('foreign','other','seller','completed',3,NULL);INSERT INTO order_finance VALUES('old','paid'),('latest','paid'),('foreign','paid');INSERT INTO sessions VALUES('seller'),('other');");
 const db={prepare(q){return {bind(...args){return {run:()=>sql.prepare(q).run(...args)}}}},async batch(stmts){sql.exec('BEGIN');try{const out=stmts.map(s=>({meta:{changes:Number(s.run().changes)}}));sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const owner={id:'owner',role:'owner'},approve=(order='latest',actor=owner)=>approveSellerEnrollment(db,actor,'seller',order,10);
 assert.equal(await approve('latest',{id:'other',role:'management'}),false);
 assert.equal(await approve('old'),false);assert.equal(await approve('foreign'),false);
 sql.exec("UPDATE order_finance SET state='quoted' WHERE order_id='latest'");assert.equal(await approve(),false);sql.exec("UPDATE order_finance SET state='paid' WHERE order_id='latest'");
 for(const table of ['management_grants','account_suspensions']){sql.exec("INSERT INTO "+table+" VALUES('seller')");assert.equal(await approve(),false);sql.exec('DELETE FROM '+table);}
 for(const table of ['completed_refunds','order_refunds']){sql.exec("INSERT INTO "+table+" VALUES('latest')");assert.equal(await approve(),false);sql.exec('DELETE FROM '+table);}
 sql.exec("INSERT INTO receipt_refunds VALUES('latest','partial_cancel')");assert.equal(await approve(),false);sql.exec("DELETE FROM receipt_refunds");
 sql.exec("INSERT INTO orders VALUES('job','other','gta','processing',4,'seller')");assert.equal(await approve(),false);sql.exec("DELETE FROM orders WHERE id='job'");
 assert.equal(sql.prepare('SELECT count(*) n FROM audit_events').get().n,0);assert.equal(sql.prepare('SELECT count(*) n FROM sessions').get().n,2);
 assert.equal(await approve(),true);assert.equal(await approve(),false);
 assert.equal(sql.prepare("SELECT role FROM users WHERE id='seller'").get().role,'seller');assert.deepEqual(sql.prepare('SELECT user_id FROM sessions').all().map(r=>r.user_id),['other']);
 assert.deepEqual(sql.prepare('SELECT action,target_id FROM audit_events ORDER BY rowid').all().map(r=>[r.action,r.target_id]),[['role:customer->seller','seller'],['seller:enrollment_approved','latest']]);
 }finally{sql.close();}
});

test('Worker seller approval route requires fresh exact Discord role and Owner session',async()=>{
 const {default:worker}=await import('../v4/worker.mjs');
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY,display_name TEXT,role TEXT);CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,service_id TEXT,status TEXT,created_at INTEGER,assigned_to TEXT);CREATE TABLE order_finance(order_id TEXT PRIMARY KEY,state TEXT);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE completed_refunds(order_id TEXT);CREATE TABLE order_refunds(order_id TEXT);CREATE TABLE receipt_refunds(order_id TEXT,kind TEXT);CREATE TABLE audit_events(actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER);CREATE TABLE api_rate_limits(user_id TEXT,bucket INTEGER,hits INTEGER,PRIMARY KEY(user_id,bucket));");
 const owner='111111111111111111',target='222222222222222222',other='333333333333333333',order=crypto.randomUUID(),origin='https://fixture.invalid',cookies={};
 for(const id of [owner,target,other]){
  sql.prepare("INSERT INTO users VALUES(?,?,'customer')").run(id,'Synthetic');
  const token=crypto.randomUUID()+crypto.randomUUID();cookies[id]='nexo_session='+token;
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,'0')).join('');
  sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash,id,Math.floor(Date.now()/1000)+3600);
 }
 sql.prepare("INSERT INTO orders VALUES(?,?,'seller','completed',1,NULL)").run(order,target);
 sql.prepare("INSERT INTO order_finance VALUES(?,'paid')").run(order);
 const DB={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)||null},async all(){return {results:sql.prepare(q).all(...args)}},runSync(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}}},async run(){return this.runSync()}}}}},async batch(stmts){sql.exec('BEGIN');try{const result=stmts.map(s=>s.runSync());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 let roles=[],unavailable=false;
 const env={DB,PUBLIC_ORIGIN:origin,OWNER_DISCORD_ID:owner,DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture',DISCORD_MEMBERSHIP_FETCH:async url=>unavailable?new Response('',{status:503}):Response.json({user:{id:url.split('/').at(-1)},roles:url.endsWith(target)?roles:[]})};
 const call=(actor,overrides={},data={user_id:target,order_id:order,confirmed:true})=>worker.fetch(new Request(origin+'/api/team/seller-review/approve',{method:'POST',headers:{cookie:cookies[actor],origin,'content-type':'application/json'},body:JSON.stringify(data)}),{...env,...overrides});
 assert.equal((await call(other)).status,403);assert.equal((await call(owner)).status,409);
 roles=['1553279763223814204','1511392414516903966'];assert.equal((await call(owner)).status,409);
 roles=['1553279763223814204'];unavailable=true;assert.equal((await call(owner)).status,503);unavailable=false;
 assert.equal((await call(owner,{MAINTENANCE_MODE:'true'})).status,503);
 assert.equal((await call(owner,{}, {user_id:target,order_id:order,confirmed:false})).status,400);
 assert.equal((await call(owner)).status,200);assert.equal((await call(owner)).status,409);
 assert.equal(sql.prepare("SELECT role FROM users WHERE id=?").get(target).role,'seller');
 assert.equal(sql.prepare("SELECT count(*) n FROM sessions WHERE user_id=?").get(target).n,0);
 assert.equal(sql.prepare("SELECT count(*) n FROM sessions WHERE user_id=?").get(other).n,1);
 }finally{sql.close();}
});

test('seller overview uses one account-scoped snapshot for invoice totals and enrollment',async()=>{
 const {sql,db}=fixture();try{
  let reads=0;const wrapped={prepare(q){reads++;return db.prepare(q);}};
  const a=await sellerOverview(wrapped,{id:'s1',role:'seller'});assert.equal(reads,1);assert.equal(a.verified_invoice_total,1600000);assert.equal(a.enrollment.status,'completed');
  const other=await sellerOverview(wrapped,{id:'s2',role:'seller'});assert.equal(reads,2);assert.equal(other.verified_invoice_total,999999);
 }finally{sql.close();}
});
