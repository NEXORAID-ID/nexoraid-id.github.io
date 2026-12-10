import test from 'node:test';import assert from 'node:assert/strict';import {activePresence,PRESENCE_TTL,dispatchAvailableOrder,legacyWorkerEligibleSQL} from '../v4/worker-dispatch.mjs';
test('legacy ON expires but explicit attendance stays ON',()=>{const t=20000;assert.equal(activePresence(null,t),false);assert.equal(activePresence({available:0,updated_at:t},t),false);assert.equal(activePresence({available:1,updated_at:t-PRESENCE_TTL},t),false);assert.equal(activePresence({available:1,updated_at:1,persistent:1},t),true);assert.equal(activePresence({available:0,updated_at:1,persistent:1},t),false);assert.equal(activePresence({available:1,updated_at:t},t),true);assert.equal(activePresence({available:1,updated_at:t+1},t),false);});
test('dispatch chooses randomized eligible verified worker and atomically checks availability',async()=>{let batches=0;const id='111111111111111111',customer='222222222222222222',owner='333333333333333333';const db={prepare(sql){return {all:async()=>({results:[{id:'order',customer_id:customer}]}),bind(...args){if(sql.startsWith('SELECT o.id,o.customer_id'))return {all:async()=>({results:[{id:'order',customer_id:customer}]})};if((sql.includes('RANDOM() LIMIT 5')||sql.includes('ranked AS'))){assert.match(sql,/a\.created_at>=\?/);assert.deepEqual(args.slice(0,6),[customer,owner,20000-PRESENCE_TTL,20000,'order',-25200]);if(sql.includes('ranked AS'))assert.equal(args[6],Math.floor(20000/15));return {all:async()=>({results:[{id}]})};}return {sql,args};}}},async batch(rows){batches++;assert.match(rows[0].sql,/status='requested'/);assert.match(rows[0].sql,/p.available=1/);assert.match(rows[0].sql,/account_suspensions/);assert.match(rows[0].sql,/busy.assigned_to=u.id/);assert.match(rows[0].sql,/invoice:direct_checkout/);return [{meta:{changes:1}}];}};assert.deepEqual(await dispatchAvailableOrder(db,{now:20000,owner,verifyWorker:async()=>false}),{ok:true,assigned:false});assert.equal(batches,0);assert.deepEqual(await dispatchAvailableOrder(db,{now:20000,owner,verifyWorker:async()=>true}),{ok:true,assigned:true});assert.equal(batches,1);});

test('dispatch bounds live membership checks across queued orders and rechecks presence time at write',async()=>{const now=20000,owner='999999999999999999',customer='888888888888888888',ids=Array.from({length:10},(_,i)=>String(100000000000000000n+BigInt(i)));let checks=0,batches=0;const db={prepare(sql){return {all:async()=>({results:[{id:'one',customer_id:customer},{id:'two',customer_id:customer}]}),bind(...args){if(sql.startsWith('SELECT o.id,o.customer_id'))return {all:async()=>({results:[{id:'one',customer_id:customer},{id:'two',customer_id:customer}]})};if((sql.includes('RANDOM() LIMIT 5')||sql.includes('ranked AS')))return {all:async()=>({results:ids.slice(0,5).map(id=>({id}))})};return {sql,args};}}},async batch(rows){batches++;assert.equal(rows[0].args[1],now+10);assert.equal(rows[0].args.at(-1),now+10);return [{meta:{changes:0}}];}};assert.equal((await dispatchAvailableOrder(db,{now,owner,clock:()=>now+10,verifyWorker:async()=>{checks++;return true;}})).assigned,false);assert.equal(checks,5);assert.equal(batches,10);});

test('SQLite dispatch skips twenty self-assignment-only orders and rejects conflicting ticket identity',async()=>{const {DatabaseSync}=await import('node:sqlite');const sql=new DatabaseSync(':memory:');try{sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT);CREATE TABLE worker_presence(worker_id TEXT,available INTEGER,updated_at INTEGER);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,status TEXT,assigned_to TEXT,created_at INTEGER,updated_at INTEGER);CREATE TABLE web_ticket_outbox(order_id TEXT,channel_id TEXT,message_id TEXT,delivered_at INTEGER);CREATE TABLE order_ticket_links(order_id TEXT,customer_id TEXT,channel_id TEXT,guild_id TEXT,ticket_id TEXT);CREATE TABLE ticket_closure_fences(guild_id TEXT,channel_id TEXT,ticket_id TEXT);CREATE TABLE audit_events(actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE order_finance(order_id TEXT,state TEXT);CREATE TABLE order_plans(order_id TEXT PRIMARY KEY,priority TEXT,due_at INTEGER);");const worker='111111111111111111',customer='222222222222222222',owner='333333333333333333',guild='1487728359482851348',now=20000;sql.prepare('INSERT INTO users VALUES(?,?)').run(worker,'worker');sql.prepare('INSERT INTO worker_presence VALUES(?,?,?)').run(worker,1,now);for(let i=0;i<22;i++){const id='order'+i,who=i<20?worker:customer;sql.prepare("INSERT INTO orders VALUES(?,?,'requested',NULL,?,?)").run(id,who,i,now);sql.prepare("INSERT INTO web_ticket_outbox VALUES(?,?,?,?)").run(id,'channel'+i,'message'+i,now);sql.prepare("INSERT INTO order_ticket_links VALUES(?,?,?,?,?)").run(id,i===20?worker:who,'channel'+i,guild,'ticket'+i);}const db={prepare(q){return {bind(...args){return {all:async()=>({results:sql.prepare(q).all(...args)}),run:()=>sql.prepare(q).run(...args)}}}},async batch(stmts){sql.exec('BEGIN');try{const result=stmts.map(s=>({meta:{changes:Number(s.run().changes)}}));sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};let checked=0;assert.equal((await dispatchAvailableOrder(db,{now,owner,verifyWorker:async id=>{checked++;return id===worker}})).assigned,true);assert.equal(checked,1);assert.equal(sql.prepare("SELECT assigned_to FROM orders WHERE id='order21'").get().assigned_to,worker);assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM orders WHERE status='claimed'").get().n,1);}finally{sql.close();}});

test('OFF leaves backlog, new ON worker receives next ticket without stealing assigned work',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const sql=new DatabaseSync(':memory:');
 const a='111111111111111111',b='222222222222222222',owner='333333333333333333',guild='1487728359482851348',now=20000;
 try{
 sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT);CREATE TABLE worker_presence(worker_id TEXT,available INTEGER,updated_at INTEGER);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,status TEXT,assigned_to TEXT,created_at INTEGER,updated_at INTEGER);CREATE TABLE web_ticket_outbox(order_id TEXT,channel_id TEXT,message_id TEXT,delivered_at INTEGER);CREATE TABLE order_ticket_links(order_id TEXT,customer_id TEXT,channel_id TEXT,guild_id TEXT,ticket_id TEXT);CREATE TABLE ticket_closure_fences(guild_id TEXT,channel_id TEXT,ticket_id TEXT);CREATE TABLE audit_events(actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE order_finance(order_id TEXT,state TEXT);CREATE TABLE order_plans(order_id TEXT PRIMARY KEY,priority TEXT,due_at INTEGER);");
 for(const [id,on] of [[a,1],[b,0]]){sql.prepare('INSERT INTO users VALUES(?,?)').run(id,'worker');sql.prepare('INSERT INTO worker_presence VALUES(?,?,?)').run(id,on,now);}
 sql.prepare('INSERT INTO management_grants VALUES(?)').run(a);sql.prepare('INSERT INTO users VALUES(?,?)').run('manager-only','customer');sql.prepare('INSERT INTO management_grants VALUES(?)').run('manager-only');sql.prepare('INSERT INTO worker_presence VALUES(?,?,?)').run('manager-only',1,now);
 for(let i=0;i<3;i++){const id='order'+i,c='customer'+i;sql.prepare("INSERT INTO orders VALUES(?,?,'requested',NULL,?,?)").run(id,c,i,now);sql.prepare("INSERT INTO web_ticket_outbox VALUES(?,?,?,?)").run(id,'channel'+i,'message'+i,now);sql.prepare("INSERT INTO order_ticket_links VALUES(?,?,?,?,?)").run(id,c,'channel'+i,guild,'ticket'+i);}
 const db={prepare(q){return {bind(...args){return {all:async()=>({results:sql.prepare(q).all(...args)}),run:()=>sql.prepare(q).run(...args)}}}},async batch(stmts){sql.exec('BEGIN');try{const r=stmts.map(s=>({meta:{changes:Number(s.run().changes)}}));sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const run=(maxTickets=1)=>dispatchAvailableOrder(db,{now,owner,maxTickets,verifyWorker:async()=>true});
 const assignee=id=>sql.prepare('SELECT assigned_to FROM orders WHERE id=?').get(id).assigned_to;
 sql.prepare("INSERT INTO order_plans VALUES('order2','urgent',?)").run(now+100);
 assert.equal((await run()).assigned,true);assert.equal(assignee('order2'),a);
 // Restore fixture to continue testing the original OFF/backlog contract.
 sql.exec("UPDATE orders SET assigned_to=NULL,status='requested' WHERE id='order2';DELETE FROM order_plans;DELETE FROM audit_events WHERE target_id='order2';");
 assert.equal((await run()).assigned,true);assert.equal(assignee('order0'),a);
 assert.equal((await run()).assigned,false);assert.equal(assignee('order1'),null);
 sql.prepare('UPDATE worker_presence SET available=1,updated_at=1 WHERE worker_id=?').run(b);
 sql.prepare("INSERT INTO audit_events VALUES(?,'worker:attendance:on',?,1)").run(b,b);
 assert.equal((await run()).assigned,true);assert.equal(assignee('order1'),b);assert.equal(assignee('order0'),a);
 assert.equal((await run()).assigned,false);
 sql.prepare("UPDATE orders SET status='completed' WHERE id='order1'").run();
 assert.equal((await run()).assigned,true);assert.equal(assignee('order2'),b);
 for(let i=3;i<6;i++){const id='order'+i,c='customer'+i;sql.prepare("INSERT INTO orders VALUES(?,?,'requested',NULL,?,?)").run(id,c,i,now);sql.prepare("INSERT INTO web_ticket_outbox VALUES(?,?,?,?)").run(id,'channel'+i,'message'+i,now);sql.prepare("INSERT INTO order_ticket_links VALUES(?,?,?,?,?)").run(id,c,'channel'+i,guild,'ticket'+i);}
 assert.equal((await run(2)).assigned,true);assert.equal((await run(2)).assigned,true);assert.equal((await run(2)).assigned,false);
 for(const id of [a,b])assert.equal(sql.prepare("SELECT COUNT(*) n FROM orders WHERE assigned_to=? AND status='claimed'").get(id).n,2);
 assert.equal(assignee('order5'),null);
 sql.prepare("INSERT INTO audit_events VALUES(?,'worker:capacity:3',?,?)").run(owner,a,now);
 assert.equal((await run()).assigned,true);assert.equal(assignee('order5'),a);
 sql.prepare("INSERT INTO audit_events VALUES(?,'worker:capacity:1',?,?)").run(owner,a,now);
 sql.prepare("INSERT INTO orders VALUES('order6','customer6','requested',NULL,6,?)").run(now);
 sql.prepare("INSERT INTO web_ticket_outbox VALUES('order6','channel6','message6',?)").run(now);
 sql.prepare("INSERT INTO order_ticket_links VALUES('order6','customer6','channel6',?,'ticket6')").run(guild);
 assert.equal((await run()).assigned,false);assert.equal(assignee('order6'),null);assert.equal(sql.prepare("SELECT COUNT(*) n FROM orders WHERE assigned_to=? AND status='claimed'").get(a).n,3);
 }finally{sql.close();}
});

test('rotating verification reaches a lower-ranked worker despite five stale ON rows and concurrent dispatch remains atomic',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const sql=new DatabaseSync(':memory:');
 const now=20010,owner='999999999999999999',guild='1487728359482851348',ids=Array.from({length:6},(_,i)=>String(100000000000000000n+BigInt(i)));
 try{
 sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT);CREATE TABLE worker_presence(worker_id TEXT,available INTEGER,updated_at INTEGER);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,status TEXT,assigned_to TEXT,created_at INTEGER,updated_at INTEGER);CREATE TABLE web_ticket_outbox(order_id TEXT,channel_id TEXT,message_id TEXT,delivered_at INTEGER);CREATE TABLE order_ticket_links(order_id TEXT,customer_id TEXT,channel_id TEXT,guild_id TEXT,ticket_id TEXT);CREATE TABLE ticket_closure_fences(guild_id TEXT,channel_id TEXT,ticket_id TEXT);CREATE TABLE audit_events(actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE order_finance(order_id TEXT,state TEXT);CREATE TABLE order_plans(order_id TEXT PRIMARY KEY,priority TEXT,due_at INTEGER);");
 for(const [i,id] of ids.entries()){
  sql.prepare("INSERT INTO users VALUES(?,'worker')").run(id);
  sql.prepare("INSERT INTO worker_presence VALUES(?,1,?)").run(id,now);
  for(let j=0;j<i;j++)sql.prepare("INSERT INTO audit_events VALUES(?,'order:auto_assign',?,?)").run(id,'history-'+i+'-'+j,now);
 }
 sql.prepare("INSERT INTO orders VALUES('queued','customer','requested',NULL,1,?)").run(now);
 sql.prepare("INSERT INTO web_ticket_outbox VALUES('queued','channel','message',?)").run(now);
 sql.prepare("INSERT INTO order_ticket_links VALUES('queued','customer','channel',?,'ticket')").run(guild);
 const db={prepare(q){return {bind(...args){return {all:async()=>({results:sql.prepare(q).all(...args)}),run:()=>sql.prepare(q).run(...args)}}}},async batch(stmts){sql.exec('BEGIN');try{const result=stmts.map(s=>({meta:{changes:Number(s.run().changes)}}));sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 let checks=0;const verifyWorker=async id=>{checks++;return id===ids[5];};
 assert.equal((await dispatchAvailableOrder(db,{now,owner,verifyWorker})).assigned,false);
 assert.equal(checks,5);
 const results=await Promise.all([dispatchAvailableOrder(db,{now:now+15,owner,verifyWorker}),dispatchAvailableOrder(db,{now:now+15,owner,verifyWorker})]);
 assert.equal(results.filter(x=>x.assigned).length,1);
 assert.equal(sql.prepare("SELECT assigned_to FROM orders WHERE id='queued'").get().assigned_to,ids[5]);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='order:auto_assign' AND target_id='queued'").get().n,1);
 }finally{sql.close();}
});

test('dispatch rejects a split customer mapping inserted after live worker verification, then recovers',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const sql=new DatabaseSync(':memory:');
 const worker='111111111111111111',customer='222222222222222222',owner='333333333333333333',guild='1487728359482851348',now=20000;
 try{
 sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT);CREATE TABLE worker_presence(worker_id TEXT,available INTEGER,updated_at INTEGER);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,status TEXT,assigned_to TEXT,created_at INTEGER,updated_at INTEGER);CREATE TABLE web_ticket_outbox(order_id TEXT,channel_id TEXT,message_id TEXT,delivered_at INTEGER);CREATE TABLE order_ticket_links(order_id TEXT,customer_id TEXT,channel_id TEXT,guild_id TEXT,ticket_id TEXT);CREATE TABLE ticket_closure_fences(guild_id TEXT,channel_id TEXT,ticket_id TEXT);CREATE TABLE audit_events(actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE order_finance(order_id TEXT,state TEXT);CREATE TABLE order_plans(order_id TEXT PRIMARY KEY,priority TEXT,due_at INTEGER);");
 sql.prepare("INSERT INTO users VALUES(?,'worker')").run(worker);sql.prepare('INSERT INTO worker_presence VALUES(?,1,?)').run(worker,now);
 sql.prepare("INSERT INTO orders VALUES('queued',?,'requested',NULL,1,?)").run(customer,now);
 sql.prepare("INSERT INTO web_ticket_outbox VALUES('queued','channel','message',?)").run(now);
 sql.prepare("INSERT INTO order_ticket_links VALUES('queued',?,'channel',?,'ticket')").run(customer,guild);
 const db={prepare(q){return {bind(...args){return {all:async()=>({results:sql.prepare(q).all(...args)}),run:()=>sql.prepare(q).run(...args)}}}},async batch(stmts){sql.exec('BEGIN');try{const r=stmts.map(s=>({meta:{changes:Number(s.run().changes)}}));sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const dispatch=verifyWorker=>dispatchAvailableOrder(db,{now,owner,verifyWorker});
 assert.equal((await dispatch(async()=>{sql.prepare("INSERT INTO order_ticket_links VALUES('foreign',?,'channel',?,'other')").run(owner,guild);return true;})).assigned,false);
 assert.equal(sql.prepare("SELECT status FROM orders WHERE id='queued'").get().status,'requested');
 assert.equal((await dispatch(async()=>{throw Error('must not verify conflicting mapping');})).assigned,false);
 sql.exec("DELETE FROM order_ticket_links WHERE order_id='foreign'");
 assert.equal((await dispatch(async()=>true)).assigned,true);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='order:auto_assign'").get().n,1);
 }finally{sql.close();}
});

test('legacy claim and assign guard requires active presence, capacity and different customer',async()=>{const {DatabaseSync}=await import('node:sqlite');const sql=new DatabaseSync(':memory:');try{sql.exec("CREATE TABLE users(id TEXT,role TEXT);CREATE TABLE worker_presence(worker_id TEXT,available INTEGER,updated_at INTEGER);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE audit_events(actor_id TEXT,action TEXT,target_id TEXT,created_at INTEGER);CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);INSERT INTO users VALUES('w','worker');INSERT INTO orders VALUES('one','buyer',NULL,'requested'),('two','other','w','processing'),('three','other',NULL,'requested'),('self','w',NULL,'requested')");const now=20000;const allowed=id=>Boolean(sql.prepare("SELECT "+legacyWorkerEligibleSQL('o',1)+" AS yes FROM orders o WHERE id=?").get('w',now,now-PRESENCE_TTL,id).yes);assert.equal(allowed('one'),false);sql.exec("INSERT INTO worker_presence VALUES('w',1,1)");assert.equal(allowed('three'),false);sql.exec("UPDATE worker_presence SET updated_at=20000");assert.equal(allowed('one'),false);assert.equal(allowed('three'),true);assert.equal(allowed('self'),false);sql.exec("INSERT INTO audit_events VALUES('owner','worker:capacity:2','w',20000)");assert.equal(allowed('one'),true);sql.exec("INSERT INTO account_suspensions VALUES('w')");assert.equal(allowed('one'),false);}finally{sql.close()}});
