import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {sellerProgram,sellerProgramStatus,sellerProgramReady} from '../v4/seller-program.mjs';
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
const admin='/api/team/seller-program',self='/api/seller/program';
const grant={user_id:ids.worker,active:true,expected_revision:0,reference:'Owner verified historical enrollment',confirmed:true};
test('dual capability needs exact fresh roles and Owner grant; preserves worker role and orders',async()=>{
 const f=fixture();try{
  assert.equal(await sellerProgramReady(f.db),true);
  assert.equal((await f.call('worker',self)).status,403);
  assert.equal((await f.call('seller',self)).status,200);
  for(const role of ['customer','worker','seller'])assert.equal((await f.call(role,admin,grant)).status,403);
  f.members.set(ids.worker,{status:200,roles:[roles.worker]});
  assert.equal((await f.call('owner',admin,grant)).status,409);
  f.members.set(ids.worker,{status:200,roles:[roles.worker,roles.seller]});
  f.sqlite.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES('fixture',?,9000)").run(ids.worker);
  f.sqlite.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,assigned_to,created_at,updated_at) VALUES('active',?,'gta-heist',1,'Rp100000',100000,'processing',?,1,1)").run(ids.customer,ids.worker);
  assert.equal((await f.call('owner',admin,grant)).status,200);
  assert.equal(f.sqlite.prepare('SELECT role FROM users WHERE id=?').get(ids.worker).role,'worker');
  assert.equal(f.sqlite.prepare("SELECT assigned_to FROM orders WHERE id='active'").get().assigned_to,ids.worker);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM sessions WHERE user_id=?').get(ids.worker).n,0);
  const data=(await (await f.call('worker',self)).json()).access;
  assert.equal(data.mode,'seller_worker');assert.equal(data.mod_menu_entitlement,1);
  const sale=(await(await f.call('seller',self)).json()).access;assert.equal(sale.mode,'seller_only');assert.equal(sale.mod_menu_entitlement,0);
  assert.equal((await f.call('customer',self)).status,403);
  assert.equal((await f.call('owner',admin,grant)).status,409);
  assert.equal((await f.call('owner',admin,{...grant,expected_revision:data.revision})).status,200);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM seller_program_versions').get().n,1);
  assert.equal((await f.call('owner',admin,{...grant,expected_revision:data.revision,active:false})).status,200);
  assert.equal((await f.call('worker',self)).status,403);
  assert.equal(f.sqlite.prepare("SELECT status FROM orders WHERE id='active'").get().status,'processing');
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM audit_events WHERE action LIKE 'seller:program_%'").get().n,2);
  assert.throws(()=>f.sqlite.exec('UPDATE seller_program_versions SET active=0'),/seller_program_immutable/);
  assert.throws(()=>f.sqlite.exec('DELETE FROM seller_program_versions'),/seller_program_immutable/);
 }finally{f.sqlite.close()}
});
test('dual program denies missing role, owner/management conflict, suspension and provider failure',async()=>{
 const f=fixture();try{
  assert.equal((await f.call('owner',admin,grant)).status,200);
  for(const member of [{status:503},{status:403},{status:200,roles:[roles.worker]},{status:200,roles:[roles.worker,roles.seller,roles.management]},{status:200,roles:[roles.worker,roles.seller,OWNER_ROLE_ID]}]){
   f.members.set(ids.worker,member);assert.equal((await f.call('worker',self)).status,403);
  }
  f.members.set(ids.worker,{status:200,roles:[roles.worker,roles.seller]});
  f.sqlite.prepare('INSERT INTO account_suspensions(user_id,suspended_by,suspended_at) VALUES(?,?,1)').run(ids.worker,ids.owner);
  assert.equal((await f.call('worker',self)).status,403);
  f.sqlite.exec('DELETE FROM account_suspensions');
  f.sqlite.prepare('INSERT INTO management_grants(user_id,granted_at) VALUES(?,1)').run(ids.worker);
  assert.equal((await f.call('worker',self)).status,403);
 }finally{f.sqlite.close()}
});
test('candidate gate, malformed input, and role change during verification fail closed',async()=>{
 const f=fixture();try{
  assert.equal((await f.call('owner',admin,grant,{env:{...f.env,SELLER_PROGRAM_CANDIDATE_ENABLED:'false'}})).status,503);
  assert.equal((await f.call('owner',admin,{...grant,confirmed:false})).status,400);
  assert.equal((await f.call('owner',admin,{...grant,user_id:ids.owner})).status,400);
  assert.equal((await f.call('owner',admin,{...grant,user_id:ids.customer})).status,409);
  assert.equal((await f.call('owner',admin,grant,{verify:async()=>{f.sqlite.prepare("UPDATE users SET role='customer' WHERE id=?").run(ids.worker);return {status:200,roles:[roles.worker,roles.seller]}}})).status,409);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM seller_program_versions').get().n,0);
  f.sqlite.exec('DROP TRIGGER seller_program_no_delete');
  assert.equal(await sellerProgramReady(f.db),false);
  assert.equal((await f.call('owner',admin)).status,503);
 }finally{f.sqlite.close()}
});
test('self read rechecks capability after upstream lookup and atomic grant rolls back on audit error',async()=>{
 const f=fixture();try{
  f.sqlite.exec("CREATE TRIGGER fail_program_audit BEFORE INSERT ON audit_events WHEN NEW.action='seller:program_granted' BEGIN SELECT RAISE(ABORT,'fixture_audit_error'); END");
  await assert.rejects(f.call('owner',admin,grant),/fixture_audit_error/);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM seller_program_versions').get().n,0);
  f.sqlite.exec('DROP TRIGGER fail_program_audit');assert.equal((await f.call('owner',admin,grant)).status,200);
  const result=await sellerProgramStatus(f.db,{id:ids.worker,role:'worker'},f.env,async()=>{f.sqlite.prepare('INSERT INTO seller_program_versions(user_id,active,actor_id,reference,created_at) VALUES(?,0,?,?,1001)').run(ids.worker,ids.owner,'fixture revoke');return {status:200,roles:[roles.worker,roles.seller]}});
  assert.equal(result,null);
 }finally{f.sqlite.close()}
});
