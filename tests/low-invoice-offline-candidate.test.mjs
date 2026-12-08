import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,readdirSync} from 'node:fs';import {rehearseLowInvoice} from '../v4/candidates/low-invoice-offline-rehearsal.mjs';
test('offline low invoice rehearsal preserves finance rows and dependent schema with exact checkout fee guard',()=>{
 const db=new DatabaseSync(':memory:');try{
 const dir=new URL('../v4/migrations/',import.meta.url);db.exec('PRAGMA foreign_keys=ON');for(const n of readdirSync(dir).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,4))<=30).sort())db.exec(readFileSync(new URL(n,dir),'utf8'));
 db.exec("INSERT INTO users(id,display_name,created_at) VALUES('owner','Owner fixture',1),('customer','Customer fixture',1)");
 const order=(id,amount)=>db.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at) VALUES(?,'customer','optiwindows',1,'Fixture',?,1,1)").run(id,amount);
 const invoice=(id,amount)=>db.prepare("INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES(?,?,'other','owner',1)").run(id,amount);
 order('old',150000);invoice('old',150000);order('low',5000);
 assert.throws(()=>invoice('low',5000),/CHECK constraint failed/);
 const names=()=>db.prepare("SELECT type,name FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type,name").all().map(x=>x.type+':'+x.name);
 const before=names();rehearseLowInvoice(db);assert.deepEqual(names(),before);assert.equal(db.prepare("SELECT amount FROM order_finance WHERE order_id='old'").get().amount,150000);
 invoice('low',5000);assert.equal(db.prepare("SELECT amount FROM order_finance WHERE order_id='low'").get().amount,5000);
 db.exec("INSERT INTO checkout_groups VALUES('group','customer','request','signature',1,2)");order('charged',5000);db.exec("INSERT INTO checkout_items VALUES('group','charged');INSERT INTO checkout_fee_charges VALUES('group','charged',500,'owner',2)");
 assert.throws(()=>invoice('charged',500),/checkout_charge_base_invalid/);
 invoice('charged',5500);assert.deepEqual({...db.prepare("SELECT base_amount,service_fee,amount FROM checkout_charge_components WHERE order_id='charged'").get()},{base_amount:5000,service_fee:500,amount:5500});
 assert.throws(()=>db.exec("UPDATE order_finance SET amount=500 WHERE order_id='charged'"),/checkout_charge_base_invalid/);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys,1);
 }finally{db.close();}
});
