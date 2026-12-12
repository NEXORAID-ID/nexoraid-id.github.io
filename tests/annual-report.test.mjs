import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import {reportPeriod,workspace} from '../v4/workspace.mjs';
const start=Date.parse('2025-12-31T17:00:00Z')/1000,end=Date.parse('2026-12-31T17:00:00Z')/1000;
test('annual and monthly report boundaries use WIB and reject mixed or invalid periods',()=>{
 assert.deepEqual(reportPeriod(new URLSearchParams('year=2026'),start),{value:'2026',annual:true,start,end});
 assert.deepEqual(reportPeriod(new URLSearchParams('month=2026-01'),start),{value:'2026-01',annual:false,start,end:Date.parse('2026-01-31T17:00:00Z')/1000});
 for(const q of ['year=1999','year=2101','year=','year=2026&month=2026-01','year=2026&year=2027','month=2026-13','month=2026-01&month=2026-02'])assert.equal(reportPeriod(new URLSearchParams(q),start),null,q);
});
test('annual report uses real migration schema and owner-only financial totals without write side effects',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec('PRAGMA foreign_keys=ON');const dir=new URL('../v4/migrations/',import.meta.url);
 for(const n of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort())sql.exec(await readFile(new URL(n,dir),'utf8'));
 const owner='111111111111111111',customer='222222222222222222';
 for(const id of [owner,customer])sql.prepare("INSERT INTO users(id,display_name,created_at) VALUES(?,?,1)").run(id,id);
 const insert=sql.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES(?,?,'gta-heist',1,'Rp12500',?,?)");
 for(const [i,t] of [start-1,start,end-1,end].entries())insert.run('00000000-0000-4000-8000-00000000000'+i,customer,t,t);
 const expense=sql.prepare("INSERT INTO operating_expenses(id,category,amount,note,reference,actor_id,created_at) VALUES(?,'hosting',?,'Synthetic expense',?,?,?)");
 for(const [i,t] of [start-1,start,end-1,end].entries())expense.run('expense-'+i,(i+1)*1000,'ref-'+i,owner,t);
 const DB={prepare(q){const statement=sql.prepare(q);return{args:[],bind(...a){this.args=a;return this},async all(){return{results:statement.all(...this.args)}},async first(){return statement.get(...this.args)||null}}}};
 const call=(role,q)=>workspace({p:'/api/workspace/report',m:'GET',url:new URL('https://fixture.invalid/?'+q),user:{id:owner,role},env:{DB}});
 const a=await(await call('owner','year=2026')).json();assert.equal(a.year,'2026');assert.equal(a.period,'year');assert.equal(a.counts.reduce((n,x)=>n+x.count,0),2);assert.equal(a.finance.expenses,5000);assert.equal(a.finance.cash_month.outgoing,5000);assert.deepEqual(a.finance.cash_daily.map(x=>x.day),['2026-01','2026-12']);
 const monthly=await(await call('owner','month=2026-01')).json();assert.equal(monthly.finance.expenses,2000);assert.equal(monthly.finance.cash_daily[0].day,'2026-01-01');assert.equal(monthly.period,undefined);
 const daily=await(await call('owner','day=2026-01-01')).json();assert.equal(daily.period,'day');assert.equal(daily.finance.expenses,2000);const weekly=await(await call('owner','week=2026-01-01')).json();assert.equal(weekly.period,'week');assert.equal(weekly.finance.expenses,3000);
 const mgmt=await(await call('management','year=2026')).json();assert.equal(mgmt.finance,undefined);
 for(const role of ['customer','worker','seller'])assert.equal((await call(role,'year=2026')).status,403);
 assert.equal((await call('owner','year=2026&month=2026-01')).status,400);
 assert.equal(sql.prepare('SELECT count(*) n FROM operating_expenses').get().n,4);
 }finally{sql.close();}
});
test('daily and weekly periods are calendar-valid and aligned to Monday WIB',()=>{
 const monday=Date.parse('2026-11-29T17:00:00Z')/1000;
 assert.deepEqual(reportPeriod(new URLSearchParams('week=2026-12-05'),0),{value:'2026-11-30',annual:false,kind:'week',start:monday,end:monday+7*86400});
 const d=reportPeriod(new URLSearchParams('day=2026-12-05'),0);
 assert.equal(d.start,Date.parse('2026-12-04T17:00:00Z')/1000);assert.equal(d.end-d.start,86400);
 for(const q of ['day=2026-02-30','week=2026-13-01','day=2026-12-05&month=2026-12','week=2026-12-05&week=2026-12-06','day=1999-12-31'])assert.equal(reportPeriod(new URLSearchParams(q),0),null,q);
});

test('ambiguous workspace pagination and support filters fail before reading rows',async()=>{
 const user={id:'owner',role:'owner'},DB={prepare(q){if(q.startsWith('SELECT order_id FROM all_order_settlements'))return {bind:()=>({first:async()=>null})};throw Error('unexpected query');}};
 for(const [path,q] of [['expenses','before=a&before=b'],['payouts','before=a&before=b'],['support','state=open&state=resolved'],['support','q=x&q=y'],['support','before=a&before=b']]){
  const r=await workspace({p:'/api/workspace/'+path,m:'GET',url:new URL('https://fixture.invalid/?'+q),user,env:{DB}});assert.equal(r.status,400,path+' '+q);
 }
});
