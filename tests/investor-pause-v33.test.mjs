import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {schema30Fixture} from '../v4/candidates/low-invoice-d1-rehearsal.mjs';
import {business,investorPaused} from '../v4/business.mjs';
test('investor pause protects all writes and retains existing capital and agreement',async()=>{
 const s=schema30Fixture();try{
 for(const n of ['0031_low_non_joki_invoice.sql','0032_remove_non_joki_fulfillment_fee.sql'])s.exec(readFileSync(new URL('../v4/migrations/'+n,import.meta.url),'utf8'));
 s.exec("INSERT INTO users(id,display_name,role,created_at) VALUES('owner','Fixture owner','customer',1);INSERT INTO investor_capital VALUES('old','Fixture investor',100000,'fixture-capital',1,'owner');INSERT INTO investor_attestations VALUES('old','fixture-agreement','owner',1)");
 s.exec(readFileSync(new URL('../v4/migrations/0033_pause_investor.sql',import.meta.url),'utf8'));
 const db={prepare(q){return {async first(){return s.prepare(q).get()}}}};
 assert.equal(await investorPaused(db),true);
 for(const [p,sql] of [
 ['investors',"INSERT INTO investor_capital SELECT 'new','New',1000,'new-reference',2,'owner'"],
 ['investors/attest',"INSERT INTO investor_attestations VALUES('old','new-agreement','owner',2)"],
 ['investors/post-policy',"INSERT INTO investor_post_policies VALUES('old',0,'new-agreement','owner',2)"],
 ['investors/bonus',"INSERT INTO investor_noncash_bonuses VALUES('new','old','Fixture',1,100,'new-bonus',NULL,'owner',2)"],
 ['distributions',"INSERT INTO investor_distributions VALUES('new','old','2026-01',100,70,25,5,'new-dist',2,'owner')"]]){
 assert.throws(()=>s.exec(sql),/investor_paused|investor_candidate_hold/);
 const response=await business({p:'/api/business/'+p,m:'POST',user:{id:'owner',role:'owner'},env:{DB:db},readBody:async()=>{throw Error('body must not be read')}});
 assert.equal(response.status,409);
 }
 assert.equal(s.prepare('SELECT amount FROM investor_capital').get().amount,100000);
 assert.equal(s.prepare('SELECT COUNT(*) n FROM investor_attestations').get().n,1);
 assert.deepEqual(s.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{s.close();}
});
