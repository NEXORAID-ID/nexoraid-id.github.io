import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {workspace} from '../v4/workspace.mjs';
test('staff escalation is idempotent, private, searchable and resolved only by Owner',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 const id='00000000-0000-4000-8000-000000000001';
 sql.exec("CREATE TABLE support_cases(id TEXT PRIMARY KEY,order_id TEXT,customer_id TEXT,kind TEXT,message TEXT,state TEXT,resolution TEXT,resolved_by TEXT,created_at INTEGER,resolved_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);");
 sql.prepare("INSERT INTO support_cases VALUES(?,'order','buyer','complaint','Kendala pekerjaan','open',NULL,NULL,1,NULL)").run(id);
 const DB={prepare(q){return {bind(...args){return {async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null},async run(){return {meta:{changes:sql.prepare(q).run(...args).changes}}}}}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const call=(role,actor,suffix='',method='GET',body={})=>workspace({p:'/api/workspace/support'+suffix.split('?')[0],m:method,url:new URL('https://fixture.invalid/api/workspace/support'+suffix),user:{role,id:actor},env:{DB},readBody:async()=>body,r:{}});
 for(const role of ['customer','worker','seller'])assert.equal((await call(role,'buyer','/'+id+'/escalate','POST')).status,403);
 assert.equal((await call('management','manager','/'+id+'/escalate','POST')).status,200);
 assert.equal((await call('management','manager','/'+id+'/escalate','POST')).status,200);
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='support:escalate'").get().n,1);
 const team=await (await call('management','manager','?state=escalated&q=kendala')).json();assert.equal(team.items.length,1);assert.ok(team.items[0].escalated_at);
 const buyer=await (await call('customer','buyer')).json();assert.equal(Object.hasOwn(buyer.items[0],'escalated_at'),false);
 assert.equal((await call('customer','buyer','?state=escalated')).status,403);
 assert.equal((await call('management','manager','/'+id,'POST',{resolution:'Sudah ditangani.'})).status,409);
 assert.equal((await call('owner','owner','/'+id,'POST',{resolution:'Sudah ditangani.'})).status,200);
 assert.equal((await call('management','manager','/'+id+'/escalate','POST')).status,409);
 }finally{sql.close();}
});
