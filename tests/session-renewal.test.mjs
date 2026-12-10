import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {renewWorkerSession,SESSION_MAX_AGE} from '../v4/session-renewal.mjs';
function fixture(expiry=1200,created=100){const db=new DatabaseSync(':memory:');db.exec("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT);CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER);CREATE TABLE session_metadata(token_hash TEXT PRIMARY KEY,created_at INTEGER);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);INSERT INTO users VALUES('u','worker');");db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('h','u',expiry);db.prepare('INSERT INTO session_metadata VALUES(?,?)').run('h',created);const DB={prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}}}};return {db,DB};}
const read=db=>db.prepare('SELECT expires_at FROM sessions').get()?.expires_at;
for(const [name,mutate,verify,status] of [['role removed',()=>{},false,403],['revoked during lookup',db=>db.exec('DELETE FROM sessions'),true,401],['suspended during lookup',db=>db.exec("INSERT INTO account_suspensions VALUES('u')"),true,401],['management granted during lookup',db=>db.exec("INSERT INTO management_grants VALUES('u')"),true,401],['role changed during lookup',db=>db.exec("UPDATE users SET role='customer'"),true,401]])test(name,async()=>{const {db,DB}=fixture();try{assert.equal((await renewWorkerSession(DB,'h','u',async()=>{mutate(db);return verify},()=>1000)).status,status);assert.notEqual(read(db),1900);}finally{db.close()}});
test('fresh verified role extends live worker session',async()=>{const {db,DB}=fixture();try{assert.deepEqual(await renewWorkerSession(DB,'h','u',async()=>true,()=>1000),{status:200,expires_at:1900,renewed:true});assert.equal(read(db),1900)}finally{db.close()}});
test('early refresh is no-op and skips verification',async()=>{const {db,DB}=fixture(1600);try{assert.deepEqual(await renewWorkerSession(DB,'h','u',async()=>{throw Error('unexpected')},()=>1000),{status:200,expires_at:1600,renewed:false})}finally{db.close()}});
test('absolute limit and expired session cannot be exceeded',async()=>{const cap=100+SESSION_MAX_AGE,{db,DB}=fixture(cap-10);try{assert.equal((await renewWorkerSession(DB,'h','u',async()=>true,()=>cap-100)).expires_at,cap);assert.equal((await renewWorkerSession(DB,'h','u',async()=>true,()=>cap)).status,401)}finally{db.close()}});
test('expiry during upstream check cannot be revived',async()=>{const {db,DB}=fixture();try{let t=1000;assert.equal((await renewWorkerSession(DB,'h','u',async()=>{t=1200;return true},()=>t)).status,401);assert.equal(read(db),1200)}finally{db.close()}});
test('cross-device token cannot renew another account',async()=>{const {db,DB}=fixture();try{assert.equal((await renewWorkerSession(DB,'h','other',async()=>true,()=>1000)).status,401)}finally{db.close()}});

import worker from '../v4/worker.mjs';
import {createHash} from 'node:crypto';
const origin='https://nexoraid.example',id='444444444444444444',staffRole='1511392414516903966',token='a'.repeat(72);
function endpointFixture(){
 const db=new DatabaseSync(':memory:');const t=Math.floor(Date.now()/1000);
 db.exec("CREATE TABLE users(id TEXT PRIMARY KEY,display_name TEXT,role TEXT);CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER);CREATE TABLE session_metadata(token_hash TEXT PRIMARY KEY,created_at INTEGER);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);");
 const digest=createHash('sha256').update(token).digest('hex');
 db.prepare("INSERT INTO users VALUES(?,?,'worker')").run(id,'Fixture');
 db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(digest,id,t+100);
 db.prepare("INSERT INTO session_metadata VALUES(?,?)").run(digest,t-600);
 const DB={prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)||null},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}}}};
 let lookups=0;
 const env={DB,PUBLIC_ORIGIN:origin,DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture',DISCORD_MEMBERSHIP_FETCH:async()=>{lookups++;return Response.json({user:{id},roles:[staffRole]})}};
 const refresh=(from=origin,cookie='nexo_session='+token)=>worker.fetch(new Request(origin+'/api/auth/refresh',{method:'POST',headers:{origin:from,cookie}}),env);
 return {db,env,refresh,t,lookups:()=>lookups};
}
test('refresh HTTP route extends a live verified session and updates secure cookie',async()=>{
 const {db,refresh,t}=endpointFixture();try{const r=await refresh();assert.equal(r.status,200);const body=await r.json();assert.equal(body.renewed,true);assert.ok(body.expires_at>=t+900);assert.equal(db.prepare('SELECT expires_at FROM sessions').get().expires_at,body.expires_at);const c=r.headers.getSetCookie()[0];assert.match(c,/HttpOnly/);assert.match(c,/Secure/);assert.match(c,/SameSite=Lax/);assert.match(c,/Max-Age=/)}finally{db.close()}
});
test('refresh HTTP route respects origin and maintenance before Discord or database writes',async()=>{
 const {db,env,refresh,t,lookups}=endpointFixture();try{assert.equal((await refresh('https://other.example')).status,403);env.MAINTENANCE_MODE='true';assert.equal((await refresh()).status,503);assert.equal(lookups(),0);assert.equal(db.prepare('SELECT expires_at FROM sessions').get().expires_at,t+100)}finally{db.close()}
});
test('refresh HTTP route cannot revive expired or missing sessions',async()=>{
 const {db,refresh,lookups}=endpointFixture();try{db.exec('UPDATE sessions SET expires_at=0');assert.equal((await refresh()).status,401);assert.equal((await refresh(origin,'nexo_session=invalid')).status,401);assert.equal(lookups(),0);assert.equal(db.prepare('SELECT expires_at FROM sessions').get().expires_at,0)}finally{db.close()}
});
test('refresh HTTP route refuses unavailable or revoked Discord role without prolonging expiry',async()=>{
 const {db,env,refresh,t}=endpointFixture();try{for(const response of [()=>Response.json({},{status:429}),()=>Response.json({user:{id},roles:[]})]){env.DISCORD_MEMBERSHIP_FETCH=async()=>response();assert.equal((await refresh()).status,403);assert.equal(db.prepare('SELECT expires_at FROM sessions').get().expires_at,t+100)}}finally{db.close()}
});

test('existing dual Management and Penjoki grant can renew only while membership stays verified',async()=>{const {db,DB}=fixture();try{db.exec("INSERT INTO management_grants VALUES('u')");assert.equal((await renewWorkerSession(DB,'h','u',async()=>true,()=>1000,true)).status,200);assert.equal(read(db),1900);}finally{db.close()}});

test('concurrent renewal reports actual stored expiry instead of shortening the cookie',async()=>{const {db,DB}=fixture();try{const result=await renewWorkerSession(DB,'h','u',async()=>{db.exec('UPDATE sessions SET expires_at=1950');return true;},()=>1000);assert.equal(result.expires_at,1950);assert.equal(read(db),1950);}finally{db.close();}});
