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