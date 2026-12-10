import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {business,memberCatalog} from '../v4/business.mjs';
import {sellerRatesReady,resolveSellerRate,validateSellerRate} from '../v4/seller-rates.mjs';
import {quoteSellerSalesCommission} from '../v4/seller-commission-candidate.mjs';
const schema=readFileSync(new URL('../v4/candidates/seller-rates.sql',import.meta.url),'utf8');
function fixture(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
 const dir=new URL('../v4/migrations/',import.meta.url);
 for(const n of readdirSync(dir).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,4))<=28).sort())sqlite.exec(readFileSync(new URL(n,dir),'utf8'));
 sqlite.exec("INSERT INTO users(id,display_name,created_at) VALUES('o','Owner',1),('c','Customer',1)");
 function prepare(q){let args=[];return {bind(...v){args=v;return this},async first(){return sqlite.prepare(q).get(...args)||null},async all(){return {results:sqlite.prepare(q).all(...args)}},async run(){return {meta:{changes:Number(sqlite.prepare(q).run(...args).changes)}}}}}
 const db={prepare,async batch(stmts){sqlite.exec('BEGIN');try{let out=[];for(const s of stmts)out.push(await s.run());sqlite.exec('COMMIT');return out}catch(e){sqlite.exec('ROLLBACK');throw e}}};
 const call=(role,body,enabled=true,path='/api/business/seller-rates')=>business({p:path,m:body===undefined?'GET':'POST',url:new URL('https://fixture.invalid'+path),user:{id:role==='owner'?'o':'c',role},env:{DB:db,SELLER_RATE_CANDIDATE_ENABLED:enabled?'true':'false'},readBody:async()=>body,r:new Request('https://fixture.invalid')});
 return {sqlite,db,call};
}
const input={service_id:'optiwindows',rate_bps:725,expected_revision:0,reference:'Owner fixture rate',confirmed:true};
test('candidate Seller rate API rejects all non-Owner roles, absent schema and disabled flag',async()=>{
 const {sqlite,db,call}=fixture();try{
  assert.equal(await sellerRatesReady(db),false);
  assert.equal((await call('owner')).status,503);
  sqlite.exec(schema);assert.equal(await sellerRatesReady(db),true);
  assert.equal((await call('owner',undefined,false)).status,503);
  assert.equal((await call('owner',input,false)).status,503);
  for(const role of ['customer','worker','seller','management']){
   assert.equal((await call(role)).status,403);assert.equal((await call(role,input)).status,403);
  }
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM seller_rate_versions').get().n,0);
  sqlite.exec('DROP TRIGGER seller_rate_no_delete');
  assert.equal(await sellerRatesReady(db),false);
  assert.equal((await call('owner',input)).status,503);
 }finally{sqlite.close()}
});
test('canonical SKU validation rejects GTA, Join Seller, unknown, invalid rate and unconfirmed changes',()=>{
 for(const patch of [{service_id:'gta-nexo-spark'},{service_id:'seller'},{service_id:'unknown'},{rate_bps:-1},{rate_bps:10001},{rate_bps:0.5},{rate_bps:'500'},{expected_revision:-1},{expected_revision:null},{reference:'x'},{confirmed:false},{actor_id:'o'}])assert.equal(validateSellerRate({...input,...patch}),null);
 assert.equal(validateSellerRate({...input,rate_bps:0}).rate_bps,0);
});
test('default rate is resolved server-side; revision CAS and append-only history protect overrides',async()=>{
 const {sqlite,db,call}=fixture();try{
  sqlite.exec(schema);
  const initial=await resolveSellerRate(db,'optiwindows');
  assert.deepEqual(initial,{rate_bps:500,revision:0});
  assert.equal(await resolveSellerRate(db,'gta-nexo-spark'),null);
  const firstQuote=quoteSellerSalesCommission({kind:'product',sellingPrice:100000,approvedRateBps:initial.rate_bps});
  assert.equal((await call('owner',input)).status,200);
  const first=await resolveSellerRate(db,'optiwindows');assert.equal(first.rate_bps,725);
  assert.ok(first.revision>0);
  assert.equal((await call('owner',input)).status,409);
  assert.equal((await call('owner',{...input,rate_bps:0,expected_revision:first.revision})).status,200);
  const zero=await resolveSellerRate(db,'optiwindows');assert.equal(zero.rate_bps,0);assert.ok(zero.revision>first.revision);
  assert.equal((await call('owner',{...input,rate_bps:500,expected_revision:first.revision})).status,409);
  assert.equal(firstQuote.commission,5000);
  assert.deepEqual(sqlite.prepare('SELECT rate_bps FROM seller_rate_versions ORDER BY id').all().map(x=>x.rate_bps),[725,0]);
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='seller:rate_update'").get().n,2);
  assert.throws(()=>sqlite.exec('UPDATE seller_rate_versions SET rate_bps=500'),/seller_rate_immutable/);
  assert.throws(()=>sqlite.exec('DELETE FROM seller_rate_versions'),/seller_rate_immutable/);
  const view=await (await call('owner')).json();assert.equal(view.default_rate_bps,500);assert.equal(view.items[0].rate_bps,0);
  assert.equal(view.items[0].id,zero.revision);assert.ok(view.eligible.includes('optiwindows'));
  assert.ok(!view.eligible.includes('gta-nexo-spark')&&!view.eligible.includes('seller'));
 }finally{sqlite.close()}
});
test('rate update rolls back if audit event cannot be written',async()=>{
 const {sqlite,db,call}=fixture();try{
  sqlite.exec(schema);
  sqlite.exec("CREATE TRIGGER fixture_audit_fail BEFORE INSERT ON audit_events WHEN NEW.action='seller:rate_update' BEGIN SELECT RAISE(ABORT,'fixture_audit_failure'); END");
  await assert.rejects(call('owner',input),/fixture_audit_failure/);
  assert.deepEqual(await resolveSellerRate(db,'optiwindows'),{rate_bps:500,revision:0});
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM seller_rate_versions').get().n,0);
 }finally{sqlite.close()}
});
test('public catalog response does not reveal private rate data or management flag',async()=>{
 const {sqlite,call,db}=fixture();try{
  sqlite.exec(schema);assert.equal((await call('owner',input)).status,200);
  const pub=await (await call('customer',undefined,true,'/api/business/catalog')).json();
  assert.equal(pub.seller_rates_enabled,undefined);
  const row=pub.services.find(s=>s.id==='optiwindows');assert.ok(row);
  for(const k of ['rate_bps','reference','seller_rate','seller_rate_revision'])assert.equal(row[k],undefined);
  const owner=await(await call('owner',undefined,true,'/api/business/catalog')).json();assert.equal(owner.seller_rates_enabled,true);
 }finally{sqlite.close()}
});

test('active custom non-joki SKU receives default Seller rate and CAS, archived or joki cannot be changed',async()=>{
 const {sqlite,db,call}=fixture();try{
 sqlite.exec(schema);
 sqlite.exec("CREATE TABLE catalog_product_registry(service_id TEXT PRIMARY KEY,kind TEXT,state TEXT);INSERT INTO catalog_product_registry VALUES('custom-fixture','other','active'),('custom-draft','other','draft'),('gta-custom-fixture','joki','active')");
 assert.deepEqual(await resolveSellerRate(db,'custom-fixture'),{rate_bps:500,revision:0});
 assert.equal(await resolveSellerRate(db,'custom-draft'),null);
 assert.equal(await resolveSellerRate(db,'gta-custom-fixture'),null);
 assert.equal((await call('owner',{...input,service_id:'custom-fixture'})).status,200);
 assert.equal((await resolveSellerRate(db,'custom-fixture')).rate_bps,725);
 assert.ok((await(await call('owner')).json()).eligible.includes('custom-fixture'));
 sqlite.exec("UPDATE catalog_product_registry SET state='archived' WHERE service_id='custom-fixture'");
 assert.equal((await call('owner',{...input,service_id:'custom-fixture'})).status,400);
 assert.equal(await resolveSellerRate(db,'custom-fixture'),null);
 }finally{sqlite.close();}
});
