import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,readdirSync} from 'node:fs';
test('schema 30 is a real upgrade preserving existing orders, invoice, stock and reservations',()=>{const db=new DatabaseSync(':memory:');try{
 const dir=new URL('../v4/migrations/',import.meta.url);db.exec('PRAGMA foreign_keys=ON');for(const n of readdirSync(dir).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,4))<=29).sort())db.exec(readFileSync(new URL(n,dir),'utf8'));
 db.exec("INSERT INTO users(id,display_name,created_at) VALUES('owner','Owner fixture',1),('customer','Customer fixture',1);INSERT INTO rental_capacity VALUES('cherax-rental-standard',2,'fixture physical stock','owner',1);INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at) VALUES('existing','customer','cherax-rental-standard',1,'Rp220.000',220000,1,1);INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES('existing',220000,'other','owner',1)");
 const before=Object.fromEntries(['orders','order_finance','rental_capacity','rental_reservations','audit_events'].map(n=>[n,db.prepare('SELECT * FROM '+n).all()]));
 db.exec(readFileSync(new URL('0030_owner_catalog_operations.sql',dir),'utf8'));
 for(const [n,rows] of Object.entries(before))assert.deepEqual(db.prepare('SELECT * FROM '+n).all(),rows);
 for(const n of ['catalog_product_registry','catalog_inventory','catalog_product_images','rental_on_demand_policy','rental_on_demand_orders'])assert.equal(db.prepare('SELECT COUNT(*) n FROM '+n).get().n,0);
 db.prepare("INSERT INTO rental_on_demand_policy VALUES('cherax-rental-standard','Owner confirmed supplier','owner',2,1)").run();
 db.exec("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at) VALUES('new-rental','customer','cherax-rental-standard',5,'Rp220.000',1100000,2,2)");
 assert.equal(db.prepare("SELECT units FROM rental_on_demand_orders WHERE order_id='new-rental'").get().units,5);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM rental_reservations").get().n,1);
 db.exec("UPDATE rental_on_demand_policy SET enabled=0,fulfillment_reference='Supplier paused' WHERE service_id='cherax-rental-standard'");
 assert.throws(()=>db.exec("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at) VALUES('too-many','customer','cherax-rental-standard',5,'Rp220.000',1100000,3,3)"),/rental_stock_unavailable/);
 assert.equal(db.prepare("SELECT fulfillment_reference FROM rental_on_demand_orders WHERE order_id='new-rental'").get().fulfillment_reference,'Owner confirmed supplier');
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}});
