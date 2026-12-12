import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import {handoffPercent,handoffOrder} from '../v4/worker-handoff.mjs';
import worker from '../v4/worker.mjs';
test('owner handoff preserves prior evidence, excludes busy/OFF, locks commission and never charges fee to worker',async()=>{
 const s=new DatabaseSync(':memory:');s.exec('PRAGMA foreign_keys=ON');
 try{
 const dir=new URL('../v4/migrations/',import.meta.url);for(const n of (await readdir(dir)).filter(x=>x.endsWith('.sql')).sort())s.exec(await readFile(new URL(n,dir),'utf8'));
 const owner='111111111111111111',a='222222222222222222',b='333333333333333333',c='444444444444444444',other='555555555555555555',now=Math.floor(Date.now()/1000),id='11111111-1111-4111-8111-111111111111';
 for(const u of [owner,a,b,c,other])s.prepare('INSERT INTO users VALUES(?,?,?,1)').run(u,'fixture',[a,b,other].includes(u)?'worker':'customer');
 for(const u of [a,b,other])s.prepare('INSERT INTO worker_presence VALUES(?,?,?)').run(u,1,now);
 s.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at) VALUES(?,?,'gta-heist',1,'Rp100.000',100000,1,1)").run(id,c);
 s.prepare("INSERT INTO checkout_groups VALUES('g',?,'fixture-key','[]',1,1)").run(c);
 s.prepare("INSERT INTO checkout_items VALUES('g',?)").run(id);
 s.prepare("INSERT INTO checkout_fee_charges VALUES('g',?,500,?,1)").run(id,owner);
 s.prepare("UPDATE orders SET assigned_to=?,status='claimed' WHERE id=?").run(a,id);
 s.prepare("INSERT INTO order_finance(order_id,amount,kind,state,quoted_by,quoted_at,paid_by,paid_at,payment_ref) VALUES(?,100500,'joki','paid',?,1,?,2,'fixture-paid')").run(id,owner,owner);
 s.prepare("UPDATE orders SET status='processing' WHERE id=?").run(id);
 s.prepare("INSERT INTO order_work VALUES(?,?,?,?)").run(id,a,'Old work evidence',now-1);
 const db={prepare(q){return {args:[],bind(...args){this.args=args;return this;},async first(){return s.prepare(q).get(...this.args)||null;},async all(){return {results:s.prepare(q).all(...this.args)};},async run(){return {meta:{changes:Number(s.prepare(q).run(...this.args).changes)}};}};},async batch(stmts){s.exec('BEGIN');try{const out=[];for(const stmt of stmts)out.push(await stmt.run());s.exec('COMMIT');return out;}catch(e){s.exec('ROLLBACK');throw e;}}};
 const origin='https://fixture.invalid',cookies={};
 for(const u of [owner,a,b,c,other]){
  const token=crypto.randomUUID()+crypto.randomUUID();cookies[u]='nexo_session='+token;
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
  s.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest,u,now+600);
 }
 const env={DB:db,PUBLIC_ORIGIN:origin,OWNER_DISCORD_ID:owner,HANDOFF_FADLY_ID:a,HANDOFF_RIZKI_ID:b,DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture',DISCORD_MEMBERSHIP_FETCH:async u=>Response.json({user:{id:u.split('/').at(-1)},roles:['1511392414516903966']})};
 const body={worker_id:b,expected_worker_id:a,reason:'Tidak dapat melanjutkan'};
 const request=(actor,path,d,e=env)=>worker.fetch(new Request(origin+'/api/orders/'+path,{headers:{cookie:cookies[actor],origin,'content-type':'application/json'},...(d===undefined?{}:{method:'POST',body:JSON.stringify(d)})}),e);
 const call=(user={id:owner},e=env,d=body,orderId=id)=>request(user.id,orderId+'/handoff',d,e);
 assert.equal((await call(undefined,{...env,MAINTENANCE_MODE:'true'})).status,503);
 assert.equal(handoffPercent(env,a,b,'joki'),40);assert.equal(handoffPercent(env,b,a,'joki'),40);assert.equal(handoffPercent(env,a,other,'joki'),40);assert.equal(handoffPercent({...env,HANDOFF_FADLY_ID:'',HANDOFF_RIZKI_ID:''},other,b,'joki'),40);assert.equal(handoffPercent(env,a,a,'joki'),null);assert.equal(handoffPercent(env,a,b,'other'),60);
 assert.equal((await call({id:c,role:'customer'})).status,403);
 s.prepare('UPDATE worker_presence SET available=0 WHERE worker_id=?').run(b);assert.equal((await call()).status,409);
 s.prepare('UPDATE worker_presence SET available=1,updated_at=? WHERE worker_id=?').run(now-20000,b);
 s.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(?,'worker:attendance:on',?,?)").run(b,b,now-20000);
 const busy='22222222-2222-4222-8222-222222222222';s.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,status,assigned_to,created_at,updated_at) VALUES(?,?,'gta-heist',1,'Rp100.000','claimed',?,1,1)").run(busy,c,b);
 assert.equal((await call()).status,409);s.prepare("UPDATE orders SET status='cancelled' WHERE id=?").run(busy);
 assert.equal((await call()).status,200);assert.equal((await call()).status,409);
 assert.equal(s.prepare('SELECT assigned_to FROM orders WHERE id=?').get(id).assigned_to,b);
 // WEB-093: deliberately reject A-B-A under the current immutable anti-cycle policy.
 const returnToA=await call(undefined,env,{worker_id:a,expected_worker_id:b,reason:'Percobaan pengalihan kembali'});assert.equal(returnToA.status,409);
 assert.equal(s.prepare('SELECT assigned_to FROM orders WHERE id=?').get(id).assigned_to,b);
 assert.equal(s.prepare('SELECT COUNT(*) n FROM order_worker_handoffs WHERE order_id=?').get(id).n,1);
 assert.equal(s.prepare("SELECT COUNT(*) n FROM audit_events WHERE actor_id=? AND action='worker:attendance:renew'").get(b).n,1);
 assert.equal((await request(a,id)).status,404);
 const current=await request(b,id);assert.equal(current.status,200);assert.equal(Object.hasOwn(await current.json(),'handoff_history'),false);
 const buyer=await request(c,id);assert.equal(buyer.status,200);assert.equal(Object.hasOwn(await buyer.json(),'handoff_history'),false);
 const admin=await request(owner,id);assert.equal(admin.status,200);const history=await admin.json();assert.equal(history.handoff_history.length,1);assert.equal(history.handoff_history[0].from_worker,a);assert.equal(history.handoff_history[0].to_worker,b);assert.equal(history.handoff_history[0].worker_percent,40);assert.equal(history.handoff_history[0].reason,body.reason);assert.equal(history.handoff_history_truncated,false);
 assert.equal(s.prepare('SELECT previous_evidence FROM order_worker_handoffs WHERE order_id=?').get(id).previous_evidence,'Old work evidence');
 assert.throws(()=>s.prepare('UPDATE order_worker_handoffs SET worker_percent=60').run(),/handoff_immutable/);
 assert.throws(()=>s.prepare('UPDATE orders SET assigned_to=? WHERE id=?').run(other,id),/handoff_assignment_locked/);
 assert.throws(()=>s.prepare("UPDATE orders SET status='completed' WHERE id=?").run(id),/evidence_required/);
 s.prepare("UPDATE order_work SET worker_id=?,evidence='New worker evidence' WHERE order_id=?").run(b,id);
 s.prepare("UPDATE orders SET status='completed' WHERE id=?").run(id);
 const result=s.prepare('SELECT worker_id,gross,worker_share,owner_share FROM order_settlements WHERE order_id=?').get(id);
 assert.equal(result.worker_id,b);assert.equal(result.gross,100500);assert.equal(result.worker_share,40000);assert.equal(result.owner_share,60500);
 assert.equal(s.prepare('SELECT COUNT(*) n FROM order_worker_handoffs').get().n,1);
 const normal='33333333-3333-4333-8333-333333333333';
 s.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,assigned_to,created_at,updated_at) VALUES(?,?,'gta-heist',1,'Rp100.000',100000,'claimed',?,1,1)").run(normal,c,a);
 s.prepare("INSERT INTO order_finance(order_id,amount,kind,state,quoted_by,quoted_at,paid_by,paid_at,payment_ref) VALUES(?,100000,'joki','paid',?,1,?,2,'fixture-normal-paid')").run(normal,owner,owner);
 s.prepare("UPDATE orders SET status='processing' WHERE id=?").run(normal);
 assert.throws(()=>s.prepare("INSERT INTO order_worker_handoffs(order_id,from_worker,to_worker,actor_id,worker_percent,reason,created_at) VALUES(?,?,?,?,?,?,?)").run(normal,a,other,owner,60,'Invalid legacy percent',now),/handoff_policy_mismatch/);
 const normalResult=await call(undefined,env,{...body,worker_id:other},normal);
 assert.equal(normalResult.status,200);assert.equal((await normalResult.json()).worker_percent,40);
 s.prepare("INSERT INTO order_work VALUES(?,?,?,?)").run(normal,other,'Normal worker evidence',now);
 s.prepare("UPDATE orders SET status='completed' WHERE id=?").run(normal);
 const n=s.prepare('SELECT worker_share,owner_share FROM order_settlements WHERE order_id=?').get(normal);
 assert.equal(n.worker_share,40000);assert.equal(n.owner_share,60000);

 // A separate schema-35 Mabar order initially assigned to Rizki and handed to Fadly.
 const reverse='44444444-4444-4444-8444-444444444444';
 s.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,status,assigned_to,created_at,updated_at) VALUES(?,?,'gta-heist-mabar-10',1,'Rp30.002',30002,'claimed',?,1,1)").run(reverse,c,b);
 s.prepare("INSERT INTO order_finance(order_id,amount,kind,state,quoted_by,quoted_at,paid_by,paid_at,payment_ref) VALUES(?,30002,'joki','paid',?,1,?,2,'fixture-reverse-paid')").run(reverse,owner,owner);
 s.prepare("UPDATE orders SET status='processing' WHERE id=?").run(reverse);
 const reversed=await call(undefined,{...env,HANDOFF_FADLY_ID:'',HANDOFF_RIZKI_ID:''},{worker_id:a,expected_worker_id:b,reason:'Pengalihan arah sebaliknya'},reverse);
 assert.equal(reversed.status,200);assert.equal((await reversed.json()).worker_percent,40);
 s.prepare("INSERT INTO order_work VALUES(?,?,?,?)").run(reverse,a,'Reverse evidence',now);
 s.prepare("UPDATE orders SET status='completed' WHERE id=?").run(reverse);
 assert.deepEqual({...s.prepare('SELECT worker_share,owner_share FROM order_settlements WHERE order_id=?').get(reverse)},{worker_share:15001,owner_share:15001});
 assert.deepEqual({...s.prepare('SELECT heist_runs,amount FROM order_mabar_bonuses WHERE order_id=?').get(reverse)},{heist_runs:10,amount:5000});
 }finally{s.close();}
});

test('handoff uses post-Discord-verification timestamp in all guarded writes',async()=>{const owner='111111111111111111',a='222222222222222222',b='333333333333333333';const db={prepare(q){return{bind(...args){return{q,args}}}},async batch(rows){assert.equal(rows[0].args[0],200);assert.equal(rows[1].args[2],200);assert.equal(rows[2].args[7],200);return [{},{},{meta:{changes:1}}];}};const env={OWNER_DISCORD_ID:owner,DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture',DISCORD_MEMBERSHIP_FETCH:async()=>Response.json({user:{id:b},roles:['1511392414516903966']})};const input={db,env,user:{id:owner,role:'owner'},order:{id:'fixture-order',assigned_to:a,status:'processing',payment_state:'paid',invoice_kind:'joki'},body:{worker_id:b,expected_worker_id:a,reason:'Fixture handoff test'},time:100};assert.equal((await handoffOrder({...input,clock:()=>200})).status,200);assert.equal((await handoffOrder({...input,clock:()=>99})).status,503);});
