import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {historyExportPeriod} from '../v4/customer.mjs';
import {rateLimit} from '../v4/business.mjs';
test('history export accepts exact WIB month and rejects ambiguous periods',()=>{const p=x=>historyExportPeriod(new URLSearchParams(x));assert.deepEqual(p('month=2026-12'),{start:Date.parse('2026-11-30T17:00:00Z')/1000,end:Date.parse('2026-12-31T17:00:00Z')/1000,label:'2026-12'});assert.equal(p('year=2026').end,Date.parse('2026-12-31T17:00:00Z')/1000);for(const q of ['month=2026-13','month=2026-01&year=2026','year=2026&year=2026','month=2026-01&other=1'])assert.equal(p(q),null);});
test('rate limiter reclaims old actor buckets at any second without touching other actors or current quota',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec("CREATE TABLE api_rate_limits(user_id TEXT,bucket INTEGER,hits INTEGER,PRIMARY KEY(user_id,bucket));INSERT INTO api_rate_limits VALUES('a',1,4),('b',1,4),('a',200,119)");
 const db={prepare(q){return {bind(...args){return {async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}};}};}};}};
 assert.equal(await rateLimit(db,'a',12045),true);assert.equal(await rateLimit(db,'a',12045),false);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM api_rate_limits WHERE user_id='a' AND bucket=1").get().n,0);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM api_rate_limits WHERE user_id='b' AND bucket=1").get().n,1);
 }finally{sql.close();}
});
