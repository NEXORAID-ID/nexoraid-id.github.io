import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFile,readdir} from 'node:fs/promises';import {cashLedger} from '../v4/cash-ledger.mjs';
test('cash ledger excludes noncash supplier usage and protects opening balance',async()=>{
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');const dir=new URL('../v4/migrations/',import.meta.url);for(const n of (await readdir(dir)).filter(x=>x.endsWith('.sql')).sort())sql.exec(await readFile(new URL(n,dir),'utf8'));
 const actor='111111111111111111';sql.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,?)').run(actor,'Owner',1);
 const db={prepare(q){return{args:[],bind(...a){this.args=a;return this;},async first(){return sql.prepare(q).get(...this.args)||null;},async all(){return{results:sql.prepare(q).all(...this.args)}},async run(){return{meta:{changes:Number(sql.prepare(q).run(...this.args).changes)}}}}},async batch(ss){sql.exec('BEGIN');try{const result=[];for(const s of ss)result.push(await s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const call=(role,m,b)=>cashLedger({p:'/api/workspace/cash-ledger',m,user:{id:actor,role},env:{DB:db},readBody:async()=>b});
 assert.equal((await call('management','GET')).status,403);
 assert.equal((await(await call('owner','GET')).json()).estimated_balance,null);
 assert.equal((await call('owner','POST',{amount:100000,effective_at:10,reference:'opening-001',confirmed:true})).status,201);
 assert.equal((await call('owner','POST',{amount:200000,effective_at:10,reference:'opening-002',confirmed:true})).status,409);
 assert.throws(()=>sql.exec('UPDATE cash_opening SET amount=0'),/opening_immutable/);
 sql.exec("INSERT INTO suppliers VALUES('s','Supplier',11)");
 const move=sql.prepare('INSERT INTO supplier_movements VALUES(?,?,?,?,?,?,?,?)');move.run('m1','s','deposit',30000,'deposit-001','deposit',actor,12);move.run('m2','s','usage',10000,'usage-001','usage',actor,13);move.run('m3','s','withdrawal',5000,'withdraw-001','withdraw',actor,14);
 const l=await(await call('owner','GET')).json();assert.equal(l.incoming,5000);assert.equal(l.outgoing,30000);assert.equal(l.estimated_balance,75000);assert.equal(l.items.length,2);
 assert.throws(()=>sql.prepare('INSERT INTO operating_expenses VALUES(?,?,?,?,?,?,?)').run('e1','hosting',1000,'Hosting','deposit-001',actor,15),/cash_reference_conflict/);
 assert.equal((await call('management','POST',{action:'close',end_at:14,reference:'close-001',confirmed:true})).status,403);
 assert.equal((await call('owner','POST',{action:'close',end_at:14,reference:'close-001',confirmed:true})).status,201);
 const closed=(await(await call('owner','GET')).json()).closed_periods[0];
 assert.equal(closed.closing_balance,75000);assert.equal(closed.movement_count,2);
 assert.equal((await call('owner','POST',{action:'close',end_at:14,reference:'close-002',confirmed:true})).status,409);
 assert.throws(()=>move.run('m4','s','deposit',500,'deposit-004','deposit',actor,14),/cash_period_closed/);
 assert.throws(()=>sql.exec("UPDATE supplier_movements SET amount=1 WHERE id='m1'"),/cash_movement_immutable/);
 assert.throws(()=>sql.exec('DELETE FROM cash_period_closes'),/cash_close_immutable/);
 move.run('m5','s','deposit',1000,'deposit-005','deposit',actor,15);
 assert.equal((await call('owner','POST',{action:'close',end_at:15,reference:'close-003',confirmed:true})).status,201);
 assert.equal((await(await call('owner','GET')).json()).closed_periods[0].closing_balance,74000);
 sql.close();
});

test('cash ledger reports legacy duplicate references before opening that block closure',async()=>{
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');const dir=new URL('../v4/migrations/',import.meta.url);const migrations=(await readdir(dir)).filter(x=>x.endsWith('.sql')).sort();
 const actor='111111111111111111';
 for(const n of migrations){
  if(n.startsWith('0019_')){
   sql.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,?)').run(actor,'Owner',1);
   sql.exec("INSERT INTO suppliers VALUES('s','Supplier',1)");
   sql.prepare('INSERT INTO supplier_movements VALUES(?,?,?,?,?,?,?,?)').run('legacy-deposit','s','deposit',5000,'legacy-duplicate','deposit',actor,2);
   sql.prepare('INSERT INTO operating_expenses VALUES(?,?,?,?,?,?,?)').run('legacy-expense','hosting',1000,'Hosting','legacy-duplicate',actor,3);
  }
  sql.exec(await readFile(new URL(n,dir),'utf8'));
 }
 const db={prepare(q){return{args:[],bind(...a){this.args=a;return this;},async first(){return sql.prepare(q).get(...this.args)||null;},async all(){return{results:sql.prepare(q).all(...this.args)}},async run(){return{meta:{changes:Number(sql.prepare(q).run(...this.args).changes)}}}}},async batch(ss){sql.exec('BEGIN');try{const result=[];for(const s of ss)result.push(await s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const call=(m,b)=>cashLedger({p:'/api/workspace/cash-ledger',m,user:{id:actor,role:'owner'},env:{DB:db},readBody:async()=>b});
 assert.equal((await call('POST',{amount:10000,effective_at:10,reference:'opening-legacy',confirmed:true})).status,201);
 const ledger=await(await call('GET')).json();
 assert.equal(ledger.estimated_balance,10000);assert.equal(ledger.requires_reconciliation,true);assert.equal(ledger.missing_reference_count,0);
 assert.equal(ledger.duplicate_references.length,1);assert.equal(ledger.duplicate_references[0].reference,'legacy-duplicate');assert.equal(ledger.duplicate_references[0].count,2);
 assert.equal((await call('POST',{action:'close',end_at:20,reference:'close-legacy',confirmed:true})).status,409);
 sql.close();
});

test('cash reconciliation reads a single snapshot; preview limits never truncate totals',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(`CREATE TABLE cash_opening(id INTEGER,amount INTEGER,effective_at INTEGER,reference TEXT);
 CREATE TABLE cash_movements(id TEXT,kind TEXT,delta INTEGER,reference TEXT,event_at INTEGER);
 CREATE TABLE cash_period_closes(end_at INTEGER,start_at INTEGER,incoming INTEGER,outgoing INTEGER,closing_balance INTEGER,movement_count INTEGER,reference TEXT,actor_id TEXT,created_at INTEGER);`);
 let reads=0;
 const db={prepare(q){reads++;return{async first(){return sql.prepare(q).get();}}}};
 const get=async()=>{const before=reads;const response=await cashLedger({p:'/api/workspace/cash-ledger',m:'GET',user:{role:'owner'},env:{DB:db}});assert.equal(response.status,200);assert.equal(reads-before,1);return response.json();};
 const empty=await get();assert.equal(empty.estimated_balance,null);assert.equal(empty.requires_reconciliation,true);assert.equal(empty.movement_count,0);assert.deepEqual(empty.items,[]);
 sql.exec("INSERT INTO cash_opening VALUES(1,100000,10,'opening');INSERT INTO cash_movements VALUES('old1','payment',3000,'duplicate',1),('old2','expense',-1000,' duplicate ',2),('p','payment',20000,'paid',11),('e','expense',-5000,NULL,12);INSERT INTO cash_period_closes VALUES(11,10,20000,0,120000,1,'closed','owner',15);");
 const r=await get();assert.equal(r.estimated_balance,115000);assert.equal(r.incoming,20000);assert.equal(r.outgoing,5000);assert.equal(r.movement_count,2);assert.equal(r.missing_reference_count,1);assert.deepEqual(r.duplicate_references,[{reference:'duplicate',count:2}]);assert.equal(r.closed_periods[0].closing_balance,120000);assert.equal(r.items[0].id,'e');assert.equal(r.requires_reconciliation,true);
 const insert=sql.prepare('INSERT INTO cash_movements VALUES(?,?,?,?,?)');for(let i=1;i<=150;i++)insert.run('new-'+i,'payment',1,'ref-'+i,i+20);
 const capped=await get();assert.equal(capped.items.length,100);assert.equal(capped.movement_count,152);assert.equal(capped.estimated_balance,115150);
 sql.close();
});

test('cash history, duplicate investigations and closed periods are individually paginated for Owner only',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE cash_opening(id INTEGER,amount INTEGER,effective_at INTEGER,reference TEXT);CREATE TABLE cash_movements(id TEXT,kind TEXT,delta INTEGER,reference TEXT,event_at INTEGER);CREATE TABLE cash_period_closes(end_at INTEGER,start_at INTEGER,incoming INTEGER,outgoing INTEGER,closing_balance INTEGER,movement_count INTEGER,reference TEXT,actor_id TEXT,created_at INTEGER)");
 sql.exec("INSERT INTO cash_opening VALUES(1,1000,1,'fixture')");
 const ins=sql.prepare("INSERT INTO cash_movements VALUES(?,'payment',1,?,?)");for(let i=0;i<205;i++)ins.run('a-'+i,'ref-'+i,2+i);for(let i=0;i<105;i++)ins.run('b-'+i,'ref-'+i,2+i);
 const close=sql.prepare("INSERT INTO cash_period_closes VALUES(?,?,0,0,0,0,'fixture','owner',1)");for(let i=0;i<30;i++)close.run(i+2,i+1);
 const DB={prepare(q){return{async first(){return sql.prepare(q).get()},bind(...args){return{async all(){return{results:sql.prepare(q).all(...args)}}}}}}};
 const get=async(query='',role='owner')=>cashLedger({p:'/api/workspace/cash-ledger',m:'GET',user:{role},env:{DB},r:new Request('https://fixture.invalid/api/workspace/cash-ledger'+query)});
 const d=await(await get()).json();assert.equal(d.movement_count,310);assert.equal(d.duplicate_reference_count,105);assert.equal(d.estimated_balance,1310);
 for(const [page,initial,expected] of [['items',d.items,310],['duplicates',d.duplicate_references,105],['closed',d.closed_periods,30]]){
  let offset=d.next[page],rows=initial.slice();while(offset!==null){const p=await(await get('?page='+page+'&offset='+offset)).json();rows.push(...p.items);offset=p.next;}
  assert.equal(rows.length,expected);assert.equal(new Set(rows.map(x=>x.id??x.end_at??x.reference)).size,expected);
 }
 assert.equal((await get('?page=items&offset=100','management')).status,403);
 assert.equal((await get('?page=items&offset=-1')).status,400);assert.equal((await get('?page=unknown')).status,400);
 }finally{sql.close();}
});
