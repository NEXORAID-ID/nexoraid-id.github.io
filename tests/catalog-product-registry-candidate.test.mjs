import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,readdirSync} from 'node:fs';import {mutateProduct,ownerProducts,validateProduct,registryProductExists} from '../v4/candidates/catalog-product-registry.mjs';
const owner={id:'owner',role:'owner'},customer={id:'customer',role:'customer'},product={service_id:'custom-fixture-sku',name:'Produk fixture',category:'software',description:'Pengujian lokal',kind:'other',unit_amount:15000};
test('candidate product lifecycle is owner-only, versioned, archive-safe and atomic',async()=>{const sql=new DatabaseSync(':memory:');try{
 sql.exec('PRAGMA foreign_keys=ON');const dir=new URL('../v4/migrations/',import.meta.url);for(const n of readdirSync(dir).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,4))<=29).sort())sql.exec(readFileSync(new URL(n,dir),'utf8'));sql.exec(readFileSync(new URL('../v4/candidates/catalog-product-registry.sql',import.meta.url),'utf8'));
 sql.exec("INSERT INTO users(id,display_name,created_at) VALUES('owner','Owner fixture',1),('customer','Customer fixture',1)");
 const db={prepare(q){return {args:[],bind(...args){this.args=args;return this;},async run(){return {meta:{changes:Number(sql.prepare(q).run(...this.args).changes)}};},async all(){return {results:sql.prepare(q).all(...this.args)};}};},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const mutate=(action,data,user=owner)=>mutateProduct(db,user,action,data,10),key=product.service_id;
 for(const role of ['customer','management','worker','seller'])assert.equal((await mutate('create',product,{id:'customer',role})).status,403);
 assert.equal((await ownerProducts(db,customer)).status,403);
 assert.equal((await mutate('create',product)).status,200);
 assert.equal((await mutate('create',product)).status,409);
 assert.equal((await ownerProducts(db,owner)).body.items[0].state,'draft');
 assert.equal((await mutate('edit',{...product,name:'Nama baru',unit_amount:null,expected_revision:1})).status,200);
 assert.equal((await mutate('edit',{...product,expected_revision:1})).status,409);
 assert.equal((await mutate('publish',{service_id:key,expected_revision:2})).status,200);
 sql.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at) VALUES(?,'customer',?,1,'Rp15.000',15000,10,10)").run('historic-fixture',key);
 assert.equal((await mutate('archive',{service_id:key,expected_revision:3})).status,200);
 assert.equal(sql.prepare('SELECT estimate FROM orders WHERE id=?').get('historic-fixture').estimate,15000);
 assert.throws(()=>sql.exec('DELETE FROM catalog_product_registry'),/catalog_product_archive_required/);
 assert.equal((await mutate('edit',{...product,expected_revision:4})).status,409);
 assert.equal((await mutate('restore',{service_id:key,expected_revision:4})).status,200);
 assert.equal((await ownerProducts(db,owner)).body.items[0].state,'draft');
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM audit_events WHERE action LIKE 'catalog:product:%'").get().n,5);
 assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{sql.close();}});
test('custom SKU and price validation prevent collisions and changed business type',()=>{for(const bad of [{...product,service_id:'optiwindows'},{...product,kind:'joki'},{...product,unit_amount:0},{...product,unit_amount:Infinity},{...product,category:'seller'},{...product,service_id:'custom-../../bad'}])assert.equal(validateProduct(bad),null);assert.equal(validateProduct({...product,unit_amount:null}).unit_amount,null);assert.ok(validateProduct({...product,service_id:'gta-custom-boost',category:'gaming',kind:'joki'}));});


test('registry pagination covers more than 100 products and image lookup is scoped to exact SKU/state',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE catalog_product_registry(service_id TEXT PRIMARY KEY,name TEXT,category TEXT,description TEXT,kind TEXT,unit_amount INTEGER,state TEXT,revision INTEGER,created_at INTEGER,updated_at INTEGER)");
 const insert=sql.prepare("INSERT INTO catalog_product_registry VALUES(?,'fixture','software','test','other',10000,?,1,1,1)");
 for(let i=0;i<205;i++)insert.run('custom-fixture-'+String(i).padStart(3,'0'),i===1?'draft':i===2?'archived':'active');
 const db={prepare(q){return {bind(...args){return {async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)}}}}}};
 let after='',ids=[];do{const {body}=await ownerProducts(db,owner,after);ids.push(...body.items.map(x=>x.service_id));after=body.next;}while(after);
 assert.equal(ids.length,205);assert.equal(new Set(ids).size,205);
 assert.equal((await ownerProducts(db,owner,'bad cursor')).status,400);
 assert.equal(await registryProductExists(db,'custom-fixture-000'),true);
 assert.equal(await registryProductExists(db,'custom-fixture-001'),false);
 assert.equal(await registryProductExists(db,'custom-fixture-001',['draft']),true);
 assert.equal(await registryProductExists(db,'custom-fixture-002',['active','draft']),false);
 assert.equal(await registryProductExists(db,'custom-fixture-002',['archived']),true);
 }finally{sql.close();}
});

test('publication cannot put the active registry over the supported capacity',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE catalog_product_registry(service_id TEXT PRIMARY KEY,name TEXT,category TEXT,description TEXT,kind TEXT,unit_amount INTEGER,state TEXT,revision INTEGER,actor_id TEXT,created_at INTEGER,updated_at INTEGER);CREATE TABLE audit_events(actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER)");
 const ins=sql.prepare("INSERT INTO catalog_product_registry VALUES(?,'Fixture','software','Fixture','other',10000,?,1,'owner',1,1)");
 for(let i=0;i<1000;i++)ins.run('custom-bound-'+String(i).padStart(4,'0'),'active');ins.run('custom-bound-draft','draft');
 const db={prepare(q){return{bind(...args){return{async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}}}}}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const stmt of stmts)out.push(await stmt.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 assert.equal((await mutateProduct(db,owner,'publish',{service_id:'custom-bound-draft',expected_revision:1},2)).status,409);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM audit_events").get().n,0);
 assert.equal((await mutateProduct(db,owner,'archive',{service_id:'custom-bound-0000',expected_revision:1},2)).status,200);
 assert.equal((await mutateProduct(db,owner,'publish',{service_id:'custom-bound-draft',expected_revision:1},3)).status,200);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM catalog_product_registry WHERE state='active'").get().n,1000);
 }finally{sql.close();}
});
