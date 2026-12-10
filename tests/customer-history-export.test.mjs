import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import {customer} from '../v4/customer.mjs';
test('customer CSV uses own account only, safe spreadsheet text, exact WIB year and private download',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec('PRAGMA foreign_keys=ON');const dir=new URL('../v4/migrations/',import.meta.url);
 for(const n of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort())sql.exec(await readFile(new URL(n,dir),'utf8'));
 const a='111111111111111111',b='222222222222222222';
 for(const id of [a,b])sql.prepare("INSERT INTO users(id,display_name,created_at) VALUES(?,?,1)").run(id,id);
 const start=Date.parse('2025-12-31T17:00:00Z')/1000,end=Date.parse('2026-12-31T17:00:00Z')/1000;
 const insert=sql.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES(?,?,?,1,'Rp12500',?,?)");
 for(const [i,customerId,service,time] of [[1,a,'=formula',start],[2,a,'outside-year',end],[3,b,'other-private-order',start]])insert.run('00000000-0000-4000-8000-00000000000'+i,customerId,service,time,time);
 const DB={prepare(q){return{bind(...args){return{all:async()=>({results:sql.prepare(q).all(...args)})}}}}};
 const call=(id,query='',role='customer',method='GET')=>customer({p:'/api/customer/history.csv',m:method,user:{id,role},env:{DB},r:new Request('https://fixture.invalid/api/customer/history.csv'+query,{method})});
 const res=await call(a,'?year=2026');assert.equal(res.status,200);assert.match(res.headers.get('content-disposition'),/attachment/);assert.match(res.headers.get('cache-control'),/no-store/);
 const csv=await res.text();assert.match(csv,/"'=formula"/);assert.match(csv,/2026-01-01 00:00:00/);assert.doesNotMatch(csv,/outside-year|other-private-order/);
 assert.match(await(await call(a)).text(),/outside-year/);assert.doesNotMatch(await(await call(a,'','owner')).text(),/other-private-order/);
 for(const q of ['?customer_id='+b,'?year=','?year=2026&year=2027','?year=1999'])assert.equal((await call(a,q)).status,400);
 assert.equal(await call(a,'','customer','POST'),null);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM orders').get().n,3);
 }finally{sql.close();}
});
test('WEB-179/178: saved service pages are bounded, account-scoped and deletable after retirement or registry outage',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec('CREATE TABLE saved_services(user_id TEXT,service_id TEXT,created_at INTEGER,PRIMARY KEY(user_id,service_id))');
 const a='111111111111111111',b='222222222222222222',insert=sql.prepare('INSERT INTO saved_services VALUES(?,?,1)');
 for(let i=0;i<123;i++)insert.run(a,'custom-item-'+String(i).padStart(3,'0'));insert.run(b,'custom-foreign');
 const DB={prepare(q){return{bind(...args){return{all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>sql.prepare(q).run(...args),first:async()=>{throw Error('registry unavailable');}}}}}};
 const call=(id,query='',body)=>customer({p:'/api/customer/saved',m:body?'POST':'GET',user:{id,role:'customer'},env:{DB,OWNER_PRODUCT_REGISTRY_ENABLED:'true'},r:new Request('https://fixture.invalid/api/customer/saved'+query),readBody:async()=>body});
 let seen=[],cursor=null;do{const response=await call(a,cursor?'?after='+cursor:'');assert.equal(response.status,200);const d=await response.json();assert.ok(d.saved.length<=50);seen.push(...d.saved);cursor=d.next;}while(cursor);
 assert.equal(seen.length,123);assert.equal(new Set(seen).size,123);assert.ok(!seen.includes('custom-foreign'));
 for(const q of ['?after=','?after=bad%20cursor','?after=a&after=b','?user_id='+b])assert.equal((await call(a,q)).status,400);
 assert.equal((await call(a,'',{service_id:'custom-item-000',saved:false})).status,200);
 assert.equal((await call(a,'',{service_id:'custom-foreign',saved:false})).status,200);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM saved_services WHERE user_id=?').get(a).n,122);assert.equal(sql.prepare('SELECT COUNT(*) n FROM saved_services WHERE user_id=?').get(b).n,1);
 }finally{sql.close();}
});
