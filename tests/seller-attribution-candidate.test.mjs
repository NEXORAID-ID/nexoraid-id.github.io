import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {sellerAttributions} from '../v4/seller-attribution.mjs';
import {DISCORD_STAFF_ROLES as roles,OWNER_ROLE_ID} from '../v4/membership.mjs';
const ids={owner:'111111111111111111',worker:'222222222222222222',seller:'333333333333333333',customer:'444444444444444444'};
function fixture(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
 const dir=new URL('../v4/migrations/',import.meta.url);
 for(const name of readdirSync(dir).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,4))<=28).sort())sqlite.exec(readFileSync(new URL(name,dir),'utf8'));
 sqlite.exec(readFileSync(new URL('../v4/candidates/seller-program.sql',import.meta.url),'utf8'));
 for(const [role,id] of Object.entries(ids))sqlite.prepare('INSERT INTO users(id,display_name,role,created_at) VALUES(?,?,?,1)').run(id,role,role==='owner'?'customer':role);
 const env={SELLER_PROGRAM_CANDIDATE_ENABLED:'true',OWNER_DISCORD_ID:ids.owner};
 const members=new Map([[ids.worker,{status:200,roles:[roles.worker,roles.seller]}],[ids.seller,{status:200,roles:[roles.seller]}]]);
 const verify=async id=>members.get(id)||{status:403};
 function prepare(q){let args=[];return {bind(...v){args=v;return this},async first(){return sqlite.prepare(q).get(...args)||null},async all(){return {results:sqlite.prepare(q).all(...args)}},async run(){return {meta:{changes:Number(sqlite.prepare(q).run(...args).changes)}}}}}
 const db={prepare,async batch(stmts){sqlite.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sqlite.exec('COMMIT');return out}catch(e){sqlite.exec('ROLLBACK');throw e}}};env.DB=db;
 const call=(role,p,body,opts={})=>sellerProgram({p,m:body===undefined?'GET':'POST',url:new URL('https://fixture.invalid'+p+'?user_id='+ids.worker),user:{id:ids[role],role},env,verify,readBody:async()=>body,r:new Request('https://fixture.invalid'),time:1000,...opts});
 return {sqlite,db,env,members,verify,call};
}

const order='11111111-1111-4111-8111-111111111111';
const ownerRoute='/api/team/seller-attributions',selfRoute='/api/seller/attributions';
function saleFixture(){
 const f=fixture(),db=f.sqlite;
 for(const file of ['seller-rates.sql','seller-attribution.sql'])db.exec(readFileSync(new URL('../v4/candidates/'+file,import.meta.url),'utf8'));
 Object.assign(f.env,{SELLER_RATE_CANDIDATE_ENABLED:'true',SELLER_ATTRIBUTION_CANDIDATE_ENABLED:'true'});
 db.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,created_at,updated_at) VALUES(?,?,'optiwindows',1,'Rp100000',100000,'requested',1,1)").run(order,ids.customer);
 // Direct invoice marker, canonical quote and no receipts. Use real migrated database.
 db.prepare("INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES(?,100000,'other',?,1)").run(order,ids.owner);
 db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(?,'invoice:direct_checkout',?,1)").run(ids.owner,order);
 f.call=(role,p,body,opts={})=>sellerAttributions({p,m:body===undefined?'GET':'POST',url:new URL('https://fixture.invalid'+p),user:{id:ids[role],role},env:f.env,verify:f.verify,readBody:async()=>body,r:new Request('https://fixture.invalid'),time:1000,...opts});
 return f;
}
const b={order_id:order,seller_id:ids.seller,reference:'Owner verified sale source',confirmed:true};
test('manual attribution stores trusted base and default rate once, never creates earned balance',async()=>{
 const f=saleFixture();try{
  for(const role of ['customer','seller','worker'])assert.equal((await f.call(role,ownerRoute,b)).status,403);
  assert.equal((await f.call('owner',ownerRoute,{...b,rate_bps:9999})).status,400);
  const result=await f.call('owner',ownerRoute,b);assert.equal(result.status,200);assert.equal((await result.json()).earnings_enabled,false);
  const row=f.sqlite.prepare('SELECT * FROM seller_sale_attributions').get();
  assert.equal(row.base_amount,100000);assert.equal(row.rate_bps,500);assert.equal(row.rate_revision,0);
  assert.equal((await f.call('owner',ownerRoute,b)).status,409);
  f.sqlite.prepare('INSERT INTO seller_rate_versions(service_id,rate_bps,actor_id,reference,created_at) VALUES(?,?,?,?,?)').run('optiwindows',750,ids.owner,'new future rate',1001);
  const data=await(await f.call('seller',selfRoute)).json();assert.equal(data.items.length,1);assert.equal(data.items[0].rate_bps,500);assert.equal(data.earnings_enabled,false);
  for(const key of ['customer_id','actor_id','reference','seller_id'])assert.equal(data.items[0][key],undefined);
  assert.equal((await f.call('worker',selfRoute)).status,403);
  f.members.set(ids.seller,{status:200,roles:[]});const historical=await(await f.call('seller',selfRoute)).json();assert.equal(historical.read_only,true);assert.equal(historical.items.length,1);assert.equal((await f.call('customer',selfRoute)).status,403);assert.equal((await f.call('seller',ownerRoute,b)).status,403);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='seller:attribution_created'").get().n,1);
  assert.throws(()=>f.sqlite.exec('UPDATE seller_sale_attributions SET rate_bps=0'),/seller_attribution_immutable/);
  assert.throws(()=>f.sqlite.exec('DELETE FROM seller_sale_attributions'),/seller_attribution_immutable/);
 }finally{f.sqlite.close()}
});
test('self-purchase, unverified seller, revoked grant and disabled gate fail closed',async()=>{
 const f=saleFixture();try{
  assert.equal((await f.call('owner',ownerRoute,b,{env:{...f.env,SELLER_ATTRIBUTION_CANDIDATE_ENABLED:'false'}})).status,503);
  assert.equal((await f.call('owner',ownerRoute,{...b,seller_id:ids.worker})).status,409);
  f.members.set(ids.seller,{status:200,roles:[]});
  assert.equal((await f.call('owner',ownerRoute,b)).status,409);
  f.members.set(ids.seller,{status:200,roles:[roles.seller]});
  f.sqlite.prepare('UPDATE orders SET customer_id=? WHERE id=?').run(ids.seller,order);
  assert.equal((await f.call('owner',ownerRoute,b)).status,409);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM seller_sale_attributions').get().n,0);
 }finally{f.sqlite.close()}
});
test('attribution audit failure rolls back the snapshot',async()=>{
 const f=saleFixture();try{
  f.sqlite.exec("CREATE TRIGGER fail_attribution_audit BEFORE INSERT ON audit_events WHEN NEW.action='seller:attribution_created' BEGIN SELECT RAISE(ABORT,'fixture_attribution_audit'); END");
  await assert.rejects(f.call('owner',ownerRoute,b),/fixture_attribution_audit/);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM seller_sale_attributions').get().n,0);
 }finally{f.sqlite.close()}
});

test('SQL attribution guard rejects forged rates, amounts, identity, revision and chronology',async()=>{
 const f=saleFixture();try{
  const stmt=f.sqlite.prepare('INSERT INTO seller_sale_attributions(order_id,seller_id,service_id,base_amount,rate_bps,rate_revision,program_revision,actor_id,reference,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)');
  const valid=[order,ids.seller,'optiwindows',100000,500,0,0,ids.owner,'fixture direct write',1000];
  for(const [index,value] of [[1,ids.customer],[1,ids.worker],[2,'gta-heist'],[3,99999],[4,600],[5,1],[6,1],[9,0]]){
   const args=[...valid];args[index]=value;assert.throws(()=>stmt.run(...args),/seller_attribution_not_eligible/);
  }
  f.sqlite.prepare('INSERT INTO seller_rate_versions(service_id,rate_bps,actor_id,reference,created_at) VALUES(?,?,?,?,?)').run('optiwindows',0,ids.owner,'fixture override',999);
  assert.throws(()=>stmt.run(...valid),/seller_attribution_not_eligible/);
  assert.equal((await f.call('owner',ownerRoute,b)).status,200);
  const row=f.sqlite.prepare('SELECT * FROM seller_sale_attributions').get();assert.equal(row.rate_bps,0);assert.equal(row.rate_revision,1);
 }finally{f.sqlite.close()}
});
test('attribution readiness rejects missing insert guard and future revision',async()=>{
 const f=saleFixture();try{
  const trigger=f.sqlite.prepare("SELECT sql FROM sqlite_master WHERE name='seller_attribution_insert_guard'").get().sql;
  f.sqlite.exec('DROP TRIGGER seller_attribution_insert_guard');assert.equal((await f.call('owner',ownerRoute,b)).status,503);f.sqlite.exec(trigger);
  f.sqlite.prepare('INSERT INTO seller_rate_versions(service_id,rate_bps,actor_id,reference,created_at) VALUES(?,?,?,?,?)').run('optiwindows',500,ids.owner,'future fixture revision',1001);
  assert.equal((await f.call('owner',ownerRoute,b)).status,409);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM seller_sale_attributions').get().n,0);
 }finally{f.sqlite.close()}
});

test('Seller attribution history uses newest creation time and a scoped cursor',async()=>{
 const f=saleFixture();try{
  assert.equal((await f.call('owner',ownerRoute,b)).status,200);
  const older='ffffffff-ffff-4fff-8fff-ffffffffffff',newer='00000000-0000-4000-8000-000000000001';
  for(const [key,t] of [[older,900],[newer,1100]]){
   f.sqlite.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at) VALUES(?,?,'optiwindows',1,'Rp100000',100000,1,1)").run(key,ids.customer);
   f.sqlite.prepare("INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at) VALUES(?,100000,'other',?,1)").run(key,ids.owner);
   f.sqlite.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(?,'invoice:direct_checkout',?,1)").run(ids.owner,key);
   assert.equal((await f.call('owner',ownerRoute,{...b,order_id:key},{time:t})).status,200);
  }
  const all=await(await f.call('seller',selfRoute)).json();assert.deepEqual(all.items.map(x=>x.order_id),[newer,order,older]);
  const next=await(await f.call('seller',selfRoute,undefined,{url:new URL('https://fixture.invalid'+selfRoute+'?before='+order)})).json();assert.deepEqual(next.items.map(x=>x.order_id),[older]);
 }finally{f.sqlite.close();}
});

test('WEB-200: overpayment correction is distinct from order-principal refund in seller history',async()=>{
 const f=saleFixture();try{
  assert.equal((await f.call('owner',ownerRoute,b)).status,200);
  // Shadow the receipt refund table only in this isolated test connection.
  // This tests the exact read projection, not authorization to create refunds.
  const db=f.sqlite;
  db.exec("CREATE TEMP TABLE receipt_refunds(id TEXT,order_id TEXT,kind TEXT,amount INTEGER,reference TEXT,actor_id TEXT,created_at INTEGER)");
  db.prepare("INSERT INTO receipt_refunds(id,order_id,kind,amount,reference,actor_id,created_at) VALUES(?,?,'overpayment',500,'fixture-overpay',?,1001)").run('refund-overpay',order,ids.owner);
  const history=async()=>(await(await f.call('seller',selfRoute)).json()).items[0];
  const corrected=await history();assert.equal(corrected.refund_review,0);assert.equal(corrected.overpayment_corrected,1);
  db.prepare("INSERT INTO receipt_refunds(id,order_id,kind,amount,reference,actor_id,created_at) VALUES(?,?,'partial_cancel',500,'fixture-principal',?,1002)").run('refund-principal',order,ids.owner);
  const refunded=await history();assert.equal(refunded.refund_review,1);assert.equal(refunded.overpayment_corrected,1);
  assert.equal(refunded.base_amount,100000);assert.equal(refunded.rate_bps,500);
  assert.equal((await f.call('seller',selfRoute,undefined,{url:new URL('https://fixture.invalid'+selfRoute+'?before='+order+'&before='+order)})).status,400);
 }finally{f.sqlite.close();}
});
