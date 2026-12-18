import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {listOrders} from '../v4/operations.mjs';

function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(`CREATE TABLE orders(id TEXT,customer_id TEXT,service_id TEXT,quantity INTEGER,catalog_price TEXT,estimate INTEGER,status TEXT,assigned_to TEXT,created_at INTEGER,updated_at INTEGER);
 CREATE TABLE audit_events(id INTEGER PRIMARY KEY,actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);
 CREATE TABLE order_finance(order_id TEXT,amount INTEGER,kind TEXT,state TEXT,paid_at INTEGER);
 CREATE TABLE order_payment_totals(order_id TEXT,received INTEGER,partial_returned INTEGER,excess_returned INTEGER);
 CREATE TABLE order_plans(order_id TEXT,priority INTEGER,due_at INTEGER);
 CREATE TABLE order_work(order_id TEXT,submitted_at INTEGER);
 CREATE TABLE order_receipts(order_id TEXT);
 CREATE TABLE payment_claims(order_id TEXT);
 CREATE TABLE order_attachments(order_id TEXT,kind TEXT);
 CREATE TABLE order_refunds(order_id TEXT,amount INTEGER);
 CREATE TABLE completed_refunds(order_id TEXT,amount INTEGER);
 CREATE TABLE order_cost_basis(order_id TEXT);`);
 const adapter={prepare(query){let values=[];return{bind(...args){values=args;return this;},all(){return{results:sql.prepare(query).all(...values)}}};}};
 return{sql,adapter};
}

test('bounded order pages return a stable cursor, exact scoped count and no cross-customer rows',async()=>{
 const {sql,adapter}=fixture();
 try{
  for(let n=0;n<13;n++)sql.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?,?)').run(`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`,'customer','sku-'+n,1,'Rp100',100,'requested',null,100+n,100+n);
  sql.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?,?)').run('00000000-0000-4000-8000-000000000099','other','private-sku',1,'Rp100',100,'requested',null,999,999);
  const user={id:'customer',role:'customer'};
  const first=await (await listOrders(adapter,user,new URL('https://fixture/api/orders?limit=8'))).json();
  assert.equal(first.total,13);assert.equal(first.orders.length,8);assert.ok(first.next);
  const second=await (await listOrders(adapter,user,new URL('https://fixture/api/orders?limit=8&cursor='+encodeURIComponent(first.next)))).json();
  const ids=[...first.orders,...second.orders].map(order=>order.id);
  assert.equal(second.total,13);assert.equal(second.orders.length,5);assert.equal(second.next,null);
  assert.equal(new Set(ids).size,13);assert.equal(ids.length,13);assert.ok(!ids.includes('00000000-0000-4000-8000-000000000099'));
  const exhausted=await (await listOrders(adapter,user,new URL('https://fixture/api/orders?limit=8&cursor='+encodeURIComponent('100:00000000-0000-4000-8000-000000000000')))).json();
  assert.equal(exhausted.total,13);assert.deepEqual(exhausted.orders,[]);assert.equal(exhausted.next,null);
  const noMatches=await (await listOrders(adapter,user,new URL('https://fixture/api/orders?q=private-sku&cursor='+encodeURIComponent(first.next)))).json();
  assert.equal(noMatches.total,0);assert.deepEqual(noMatches.orders,[]);
  const defaultPage=await (await listOrders(adapter,user,new URL('https://fixture/api/orders'))).json();
  assert.equal(defaultPage.orders.length,13);assert.equal(defaultPage.next,null);
  assert.equal((await listOrders(adapter,user,new URL('https://fixture/api/orders?limit=51'))).status,400);
  assert.equal((await listOrders(adapter,user,new URL('https://fixture/api/orders?limit=8&limit=8'))).status,400);
 }finally{sql.close();}
});