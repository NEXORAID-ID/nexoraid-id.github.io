import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,readdirSync} from 'node:fs';
function fixture(){const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');const dir=new URL('../v4/migrations/',import.meta.url);for(const n of readdirSync(dir).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,4))<=29).sort())db.exec(readFileSync(new URL(n,dir),'utf8'));return db;}
const candidate=(db,name)=>db.exec(readFileSync(new URL('../v4/candidates/'+name,import.meta.url),'utf8'));
test('dual role handoff candidate preserves commission, active work and security guards',()=>{const db=fixture();try{
 const owner='111111111111111111',a='222222222222222222',b='333333333333333333',c='444444444444444444',t=Math.floor(Date.now()/1000);
 for(const [id,role] of [[owner,'customer'],[a,'worker'],[b,'worker'],[c,'customer']])db.prepare('INSERT INTO users VALUES(?,?,?,1)').run(id,role,role);
 for(const id of [a,b])db.prepare('INSERT INTO worker_presence VALUES(?,?,?)').run(id,1,t);
 db.prepare('INSERT INTO management_grants VALUES(?,?)').run(b,t);
 const make=(id,from,ref)=>{db.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,assigned_to,created_at,updated_at) VALUES(?,?,'gta-heist',1,'Rp100.000',100000,'claimed',?,1,1)").run(id,c,from);db.prepare("INSERT INTO order_finance(order_id,amount,kind,state,quoted_by,quoted_at,paid_by,paid_at,payment_ref) VALUES(?,100000,'joki','paid',?,1,?,2,?)").run(id,owner,owner,ref);db.prepare("UPDATE orders SET status='processing' WHERE id=?").run(id);};
 const transfer=(id,from,to,percent=40)=>db.prepare("INSERT INTO order_worker_handoffs(order_id,from_worker,to_worker,actor_id,worker_percent,reason,created_at) VALUES(?,?,?,?,?,'Verified handoff',?)").run(id,from,to,owner,percent,t);
 make('first',a,'paid-first');assert.throws(()=>transfer('first',a,b),/handoff_ineligible/);
 candidate(db,'dual-role-handoff.sql');
 db.prepare('INSERT INTO management_grants VALUES(?,?)').run(a,t);
 assert.throws(()=>db.prepare("UPDATE users SET role='customer' WHERE id=?").run(a),/worker_has_active_orders/);
 db.prepare('UPDATE worker_presence SET available=0 WHERE worker_id=?').run(b);assert.throws(()=>transfer('first',a,b),/handoff_ineligible/);
 db.prepare('UPDATE worker_presence SET available=1 WHERE worker_id=?').run(b);
 assert.throws(()=>transfer('first',a,b,60),/handoff_policy_mismatch/);
 transfer('first',a,b);db.prepare('INSERT INTO order_work VALUES(?,?,?,?)').run('first',b,'Completed work evidence',t);
 db.exec("UPDATE orders SET status='completed' WHERE id='first'");assert.deepEqual({...db.prepare("SELECT worker_share,owner_share FROM order_settlements WHERE order_id='first'").get()},{worker_share:40000,owner_share:60000});
 make('reverse',b,'paid-reverse');transfer('reverse',b,a);assert.equal(db.prepare("SELECT assigned_to FROM orders WHERE id='reverse'").get().assigned_to,a);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}});
test('on-demand rental candidate keeps existing commitments and tracks new orders without inventing stock',()=>{const db=fixture();try{
 db.exec("INSERT INTO users(id,display_name,created_at) VALUES('owner','Owner fixture',1),('customer','Customer fixture',1)");
 const add=(id,sku,q)=>db.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES(?,'customer',?,?,'Rp220000',1,1)").run(id,sku,q);
 const standard='cherax-rental-standard',premium='cherax-rental-premium';
 db.prepare('INSERT INTO rental_capacity VALUES(?,?,?,?,?)').run(standard,1,'physical-check','owner',1);add('old',standard,1);
 const old={...db.prepare("SELECT * FROM rental_reservations WHERE order_id='old'").get()};
 candidate(db,'rental-on-demand.sql');assert.throws(()=>add('blocked',standard,1),/rental_stock_unavailable/);assert.throws(()=>add('premium-blocked',premium,1),/rental_stock_unavailable/);
 db.prepare('INSERT INTO rental_on_demand_policy VALUES(?,?,?,?)').run(standard,'owner fulfillment policy','owner',2);
 add('new',standard,3);assert.deepEqual({...db.prepare("SELECT * FROM rental_reservations WHERE order_id='old'").get()},old);assert.equal(db.prepare('SELECT units FROM rental_capacity').get().units,1);
 assert.equal(db.prepare("SELECT units FROM rental_on_demand_orders WHERE order_id='new'").get().units,3);assert.equal(db.prepare("SELECT COUNT(*) n FROM rental_reservations WHERE order_id='new'").get().n,0);
 assert.throws(()=>add('still-blocked',premium,1),/rental_stock_unavailable/);
 assert.throws(()=>db.exec("DELETE FROM rental_on_demand_policy"),/rental_policy_immutable/);
 assert.throws(()=>db.exec("UPDATE orders SET quantity=2 WHERE id='new'"),/rental_fulfillment_immutable/);
 db.exec("UPDATE orders SET status='cancelled' WHERE id='old'");assert.ok(db.prepare("SELECT release_at FROM rental_reservations WHERE order_id='old'").get().release_at>0);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}});
