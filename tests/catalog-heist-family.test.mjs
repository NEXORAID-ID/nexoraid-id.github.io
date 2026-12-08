import test from 'node:test';
import assert from 'node:assert/strict';
import {services} from '../services-data.js';
import {catalogParentId} from '../catalog.js';
import {memberCatalog} from '../v4/business.mjs';
import {mergeLiveCatalog} from '../live-catalog.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
function fixture(overrides){return {prepare(sql){return {bind(){return this;},async all(){return {results:sql.includes('FROM rental_capacity')?[]:overrides};}};}};}
const family=services.filter(s=>s.id==='gta-heist'||catalogParentId(s)==='gta-heist');
test('legacy heist family respects parent deactivation in public and owner catalog',async()=>{assert.equal(family.length,23);const db=fixture([{service_id:'gta-heist',enabled:0}]);const hidden=await memberCatalog(db);assert.ok(!hidden.some(s=>family.some(f=>f.id===s.id)));const all=await memberCatalog(db,true);assert.ok(all.filter(s=>family.some(f=>f.id===s.id)).every(s=>s.enabled===false));});
test('heist detail uses active exact SKU prices and removes disabled login options',async()=>{const rows=await memberCatalog(fixture([{service_id:'gta-heist-login-1',enabled:0},{service_id:'gta-heist-mabar-1',amount:7777,enabled:1}]));const merged=mergeLiveCatalog(services,{catalog_revision:1,services:rows});const parent=merged.find(s=>s.id==='gta-heist');assert.equal(parent.price,'Mulai Rp7.777');assert.ok(!parent.details.some(([k])=>k==='1X HEIST'));assert.match(parent.details.find(([k])=>k==='Tarif mabar')[1],/1x Rp7\.777/);assert.ok(!merged.some(s=>s.id==='gta-heist-login-1'));});
test('live catalog never displays orphan heist children if known parent is absent',()=>{assert.deepEqual(mergeLiveCatalog(family,{catalog_revision:1,services:family.slice(1).map(s=>({...s,enabled:true}))}),[]);});
test('guarded checkout SQL rolls back entire fixture transaction when parent is disabled',()=>{
 const source=readFileSync(new URL('../v4/customer.mjs',import.meta.url),'utf8');
 const statements=[...source.matchAll(/INSERT INTO orders\(id,([\s\S]*?)`\)/g)].map(m=>m[1]);const sql=statements.find(q=>q.includes('FROM (SELECT CASE WHEN COALESCE(c.amount,base.amount)'));assert.ok(sql,'static variant checkout statement must exist');
 const db=new DatabaseSync(':memory:');
 try{
 db.exec('PRAGMA foreign_keys=ON; CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,service_id TEXT,quantity INTEGER,catalog_price TEXT,estimate INTEGER,created_at INTEGER,updated_at INTEGER); CREATE TABLE catalog_overrides(service_id TEXT PRIMARY KEY,amount INTEGER,enabled INTEGER,promo_percent INTEGER); CREATE TABLE service_policies(service_id TEXT PRIMARY KEY,promo_start INTEGER,promo_end INTEGER,promo_min_quantity INTEGER,promo_percent INTEGER); CREATE TABLE checkout_groups(id TEXT PRIMARY KEY); CREATE TABLE checkout_items(checkout_id TEXT NOT NULL REFERENCES checkout_groups(id),order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),PRIMARY KEY(checkout_id,order_id));');
 const insert=db.prepare('INSERT INTO orders(id,'+sql);
 const run=(id,parent,sku='gta-heist-login-1')=>{db.exec('BEGIN');try{db.prepare('INSERT INTO checkout_groups VALUES(?)').run(id);insert.run(id,'c',sku,2,'Rp2.500',2,0,1,1,2500,1,2,sku,parent,0,null);db.prepare('INSERT INTO checkout_items VALUES(?,?)').run(id,id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}};
 run('a','gta-heist');assert.equal(db.prepare("SELECT estimate FROM orders WHERE id='a'").get().estimate,5000);
 db.exec("INSERT INTO catalog_overrides VALUES('gta-heist',NULL,0,0)");
 assert.throws(()=>run('b','gta-heist'),/FOREIGN KEY constraint failed/);
 assert.equal(db.prepare("SELECT count(*) AS n FROM checkout_groups WHERE id='b'").get().n,0);
 assert.equal(db.prepare("SELECT count(*) AS n FROM orders WHERE id='b'").get().n,0);
 run('c',null,'independent');
 assert.equal(db.prepare("SELECT count(*) AS n FROM orders WHERE id='c'").get().n,1);
 }finally{db.close();}
});

test('unorderable live heist variants are excluded from parent details',()=>{const rows=family.map(s=>({...s,enabled:true}));const blocked=rows.find(s=>s.id==='gta-heist-login-1');blocked.orderable=false;const merged=mergeLiveCatalog(family,{catalog_revision:1,services:rows});assert.ok(!merged.find(s=>s.id==='gta-heist').details.some(([k])=>k==='1X HEIST'));});
test('catalog reads independent policy and rental queries without waiting for either result',async()=>{let releases=[];const db={prepare(){return {bind(){return this},all(){return new Promise(resolve=>releases.push(()=>resolve({results:[]})))}}}};const pending=memberCatalog(db);assert.equal(releases.length,2);for(const release of releases)release();assert.ok((await pending).length>0);});
