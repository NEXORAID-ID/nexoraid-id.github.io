import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {business} from '../v4/business.mjs';
test('exclusive notifications hide unassigned orders and overdue counts are scoped to responsible workers',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT,last_id INTEGER);");
 for(const row of [['one','c','w','processing'],['two','c','x','processing'],['three','c',null,'requested'],['four','w',null,'requested'],['five','c','w','completed']]){
 sql.prepare("INSERT INTO orders VALUES(?,?,?,?)").run(...row);
 sql.prepare("INSERT INTO order_plans VALUES(?,1)").run(row[0]);
 sql.prepare("INSERT INTO audit_events(action,target_id,created_at) VALUES('order:create',?,1)").run(row[0]);
 }
 const DB={prepare(q){return {bind(...args){return {async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null}}}}}};
 const call=async(role,id,exclusive=true)=>(await business({p:'/api/business/notifications',m:'GET',url:new URL('https://fixture.invalid'),user:{role,id},env:{DB,WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:String(exclusive)}})).json();
 const worker=await call('worker','w');assert.deepEqual(worker.items.map(x=>x.target_id),['five','four','one']);assert.equal(worker.unread,3);assert.equal(worker.overdue,1);
 const legacy=await call('worker','w',false);assert.ok(legacy.items.some(x=>x.target_id==='three'));
 const staff=await call('owner','o');assert.equal(staff.items.length,5);assert.equal(staff.overdue,2);assert.ok(staff.items.every(x=>x.label==='Pesanan baru'&&x.unread===true));
 const buyer=await call('customer','c');assert.equal(buyer.overdue,0);assert.ok(buyer.items.every(x=>x.target_id!=='four'));
 }finally{sql.close();}
});

test('internal escalation notification is visible to staff, not to the customer or worker',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT,last_id INTEGER);INSERT INTO support_cases VALUES('case','c');INSERT INTO audit_events(id,action,target_id,created_at) VALUES(1,'support:open','case',1),(2,'support:escalate','case',2);");
 const DB={prepare(q){return {bind(...args){return {async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null}}}}}};
 const call=async(role,id)=>(await business({p:'/api/business/notifications',m:'GET',url:new URL('https://fixture.invalid'),user:{role,id},env:{DB}})).json();
 for(const role of ['owner','management']){const d=await call(role,'m');assert.equal(d.unread,2);assert.equal(d.items[0].action,'support:escalate');}
 for(const role of ['customer','worker','seller']){const d=await call(role,'c');assert.equal(d.unread,1);assert.deepEqual(d.items.map(x=>x.action),['support:open']);}
 }finally{sql.close();}
});

test('former assignee gets only transfer notice and no later order or finance events',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT,last_id INTEGER);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);INSERT INTO orders VALUES('order','buyer','new','processing');INSERT INTO order_worker_handoffs VALUES('order','old','new','owner',2);INSERT INTO audit_events VALUES(1,'order:create','order',1,'buyer'),(2,'order:handoff','order',2,'owner'),(3,'work:evidence','order',3,'new'),(4,'finance:cost-basis','order',4,'owner'),(5,'order:handoff','order',4,'owner');");
 const DB={prepare(q){return {bind(...args){return {async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null}}}}}};
 const call=async(role,id)=>(await business({p:'/api/business/notifications',m:'GET',url:new URL('https://fixture.invalid'),user:{role,id},env:{DB,WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true'}})).json();
 const former=await call('worker','old');assert.equal(former.unread,1);assert.deepEqual(former.items.map(x=>x.id),[2]);assert.equal(former.overdue,0);
 const next=await call('worker','new');assert.ok(next.items.some(x=>x.id===2));assert.ok(next.items.some(x=>x.id===3));assert.ok(next.items.every(x=>x.id!==4));
 assert.deepEqual((await call('worker','unrelated')).items,[]);
 assert.deepEqual((await call('customer','old')).items,[]);
 }finally{sql.close();}
});

test('notification read cursor cannot advance through events invisible to the actor',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT PRIMARY KEY,last_id INTEGER);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);INSERT INTO orders VALUES('mine','buyer',NULL,'requested'),('foreign','other',NULL,'requested');INSERT INTO audit_events VALUES(1,'order:create','mine',1,'buyer'),(2,'order:create','foreign',2,'other'),(3,'finance:cost-basis','mine',3,'owner');");
 const DB={prepare(q){return {bind(...args){return {async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null},async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}}}}}}}};
 const call=(role,id,m='GET',body)=>business({p:'/api/business/notifications'+(m==='POST'?'/read':''),m,url:new URL('https://fixture.invalid'),user:{role,id},env:{DB,WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true'},readBody:async()=>body});
 assert.equal((await call('customer','buyer','POST',{last_id:999})).status,200);
 assert.equal(sql.prepare("SELECT last_id FROM notification_reads WHERE user_id='buyer'").get().last_id,1);
 assert.equal((await (await call('customer','buyer')).json()).unread,0);
 assert.equal((await call('seller','unrelated','POST',{last_id:999})).status,200);
 assert.equal(sql.prepare("SELECT last_id FROM notification_reads WHERE user_id='unrelated'").get().last_id,0);
 sql.exec("INSERT INTO audit_events VALUES(4,'payment:verified','mine',4,'owner')");
 assert.equal((await (await call('customer','buyer')).json()).unread,1);
 assert.equal((await call('customer','buyer','POST',{last_id:2})).status,200);
 assert.equal((await (await call('customer','buyer')).json()).unread,1);
 assert.equal((await call('owner','owner','POST',{last_id:999})).status,200);
 assert.equal(sql.prepare("SELECT last_id FROM notification_reads WHERE user_id='owner'").get().last_id,4);
 }finally{sql.close();}
});

test('five roles only receive meaningful events; summary avoids item fetch; read cursor follows same allowlist',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT PRIMARY KEY,last_id INTEGER);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);INSERT INTO orders VALUES('a','c','w','processing'),('b','s',NULL,'requested');INSERT INTO payout_requests VALUES('pay','w');INSERT INTO audit_events VALUES(1,'order:create','a',1,'c'),(2,'finance:cost-basis','a',2,'o'),(3,'payment:proof_consumed:private','a',3,'o'),(4,'order:auto_assign','a',4,'o'),(5,'payment:verified','a',5,'o'),(6,'payout:approved','pay',6,'o'),(7,'seller:program_granted','s',7,'o'),(8,'order:completed_by_ticket_delete:internal','a',8,'o'),(9,'order:create','b',9,'s');");
 let lists=0;const DB={prepare(q){return {bind(...args){return {async all(){lists++;return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null},async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}}}}}}}};
 const call=(role,id,{summary=false,read}={})=>business({p:'/api/business/notifications'+(read===undefined?'':'/read'),m:read===undefined?'GET':'POST',url:new URL('https://fixture.invalid'+(summary?'?summary=1':'')),user:{role,id},env:{DB,WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true'},readBody:async()=>({last_id:read})});
 for(const [role,id,expected] of [['owner','o',[9,8,6,5,4,1]],['management','m',[9,8,5,4,1]],['worker','w',[8,6,5,4,1]],['customer','c',[8,5,1]],['seller','s',[9,7]]]){
  const data=await (await call(role,id)).json();assert.deepEqual(data.items.map(x=>x.id),expected);assert.ok(data.items.every(x=>x.label&&!x.label.includes(':')));
  const before=lists,brief=await (await call(role,id,{summary:true})).json();assert.equal(lists,before);assert.deepEqual(brief.items,[]);assert.equal(brief.unread,expected.length);assert.equal(brief.latest,Math.max(...expected));
 }
 await call('customer','c',{read:999});assert.equal(sql.prepare("SELECT last_id FROM notification_reads WHERE user_id='c'").get().last_id,8);
 assert.equal((await (await call('customer','c')).json()).unread,0);
 }finally{sql.close();}
});

test('seller events follow attributed seller and payout ownership, not buyer ownership; missing optional schema is safe',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT PRIMARY KEY,last_id INTEGER);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);INSERT INTO orders VALUES('sale','buyer',NULL,'completed'),('foreign','other',NULL,'completed');INSERT INTO audit_events VALUES(1,'seller:attribution_created','sale',1,'o'),(2,'seller:commission_reviewed','sale',2,'o'),(3,'seller:candidate_earning','sale',3,'o'),(4,'seller:payout_intent_approved','pay',4,'o'),(5,'seller:payout_external_recorded','pay',5,'o'),(6,'seller:candidate_earning','foreign',6,'o'),(7,'seller:payout_intent_approved','otherpay',7,'o');");
 const DB={prepare(q){return {async first(){return sql.prepare(q).get()||null},bind(...args){return {async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null},async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}}}}}}}};
 const call=(role,id,read,enabled=true)=>business({p:'/api/business/notifications'+(read===undefined?'':'/read'),m:read===undefined?'GET':'POST',url:new URL('https://fixture.invalid'),user:{role,id},env:{DB,WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true',SELLER_ATTRIBUTION_CANDIDATE_ENABLED:String(enabled)},readBody:async()=>({last_id:read})});
 assert.deepEqual((await (await call('seller','s')).json()).items,[]);
 sql.exec("CREATE TABLE seller_sale_attributions(order_id TEXT,seller_id TEXT);CREATE TABLE seller_payout_intents(id TEXT,seller_id TEXT);INSERT INTO seller_sale_attributions VALUES('sale','s'),('foreign','other');INSERT INTO seller_payout_intents VALUES('pay','s'),('otherpay','other');");
 for(const [role,id,ids] of [['seller','s',[5,4,3,2,1]],['worker','s',[5,4,3,2,1]],['owner','o',[7,6,5,4,3,2,1]],['management','m',[]],['customer','buyer',[]],['seller','unrelated',[]]]){
 const data=await (await call(role,id)).json();assert.deepEqual(data.items.map(x=>x.id),ids);
 }
 assert.deepEqual((await (await call('seller','s',undefined,false)).json()).items,[]);
 await call('seller','s',999);assert.equal(sql.prepare("SELECT last_id FROM notification_reads WHERE user_id='s'").get().last_id,5);
 assert.equal((await (await call('seller','s')).json()).unread,0);
 }finally{sql.close();}
});

test('Discord order done appears only within existing authorized order scope',async()=>{const sql=new DatabaseSync(':memory:');try{sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT,last_id INTEGER);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);INSERT INTO orders VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','c','w','completed');INSERT INTO audit_events VALUES(1,'order:done:discord:111111111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',1,'w');");const DB={prepare(q){return {bind(...args){return {async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null}}}}}};for(const [role,id,expected] of [['owner','o',1],['management','m',1],['worker','w',1],['customer','c',1],['seller','s',0],['worker','other',0]]){const r=await(await business({p:'/api/business/notifications',m:'GET',url:new URL('https://fixture.invalid'),user:{role,id},env:{DB,WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true'}})).json();assert.equal(r.items.length,expected);if(expected){assert.equal(r.items[0].label,'Pesanan selesai');assert.equal(r.items[0].order_id,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');}}}finally{sql.close();}});


test('WEB-076/077/078/280: verified management seller receives personal seller events, refund events remain owner/customer scoped',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT PRIMARY KEY,last_id INTEGER);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);CREATE TABLE seller_sale_attributions(order_id TEXT,seller_id TEXT);CREATE TABLE seller_payout_intents(id TEXT,seller_id TEXT);INSERT INTO orders VALUES('mine','buyer',NULL,'completed'),('foreign','other',NULL,'completed');INSERT INTO seller_sale_attributions VALUES('mine','m'),('foreign','other');INSERT INTO seller_payout_intents VALUES('pay','m'),('otherpay','other');INSERT INTO audit_events VALUES(1,'seller:program_granted','m',1,'o'),(2,'seller:attribution_created','mine',2,'o'),(3,'seller:payout_external_recorded','pay',3,'o'),(4,'seller:payout_external_recorded','otherpay',4,'o'),(5,'refund:overpayment','mine',5,'o'),(6,'refund:partial_cancel','mine',6,'o');");
 const DB={prepare(q){return {async first(){return sql.prepare(q).get()||null},bind(...args){return {async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null}}}}}};
 const call=async(user)=>(await business({p:'/api/business/notifications',m:'GET',url:new URL('https://fixture.invalid'),user,env:{DB,WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true',SELLER_ATTRIBUTION_CANDIDATE_ENABLED:'true'}})).json();
 const manager=await call({role:'management',id:'m',seller_access:true});
 assert.deepEqual(manager.items.map(x=>x.id),[6,5,3,2,1]);
 assert.deepEqual((await call({role:'management',id:'m',seller_access:false})).items.map(x=>x.id),[6,5,1]);
 assert.deepEqual((await call({role:'customer',id:'buyer'})).items.map(x=>x.id),[6,5]);
 assert.deepEqual((await call({role:'customer',id:'unrelated'})).items,[]);
 }finally{sql.close();}
});

test('notification pages do not drop older visible events or include another buyer',async()=>{const sql=new DatabaseSync(':memory:');try{sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT PRIMARY KEY,last_id INTEGER);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);INSERT INTO orders VALUES('a','buyer',NULL,'requested'),('b','other',NULL,'requested')");const insert=sql.prepare("INSERT INTO audit_events VALUES(?,'order:create',?,1,'fixture')");for(let i=1;i<=45;i++)insert.run(i,i===22?'b':'a');const DB={prepare(q){return{bind(...args){return{async all(){return{results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null}}}}}};const call=async(before)=>business({p:'/api/business/notifications',m:'GET',url:new URL('https://fixture.invalid'+(before?'?before='+before:'')),user:{role:'customer',id:'buyer'},env:{DB,WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true'}});let cursor=null,ids=[];do{const d=await(await call(cursor)).json();ids.push(...d.items.map(x=>x.id));cursor=d.next;}while(cursor);assert.equal(ids.length,44);assert.equal(new Set(ids).size,44);assert.ok(!ids.includes(22));assert.equal((await call('invalid')).status,400);}finally{sql.close();}});

test('actual transition events use readable labels and former workers retain only their own payout history',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 const order='00000000-0000-4000-8000-000000000001';
 sql.exec("CREATE TABLE orders(id TEXT,customer_id TEXT,assigned_to TEXT,status TEXT);CREATE TABLE order_plans(order_id TEXT,due_at INTEGER);CREATE TABLE audit_events(id INTEGER PRIMARY KEY,action TEXT,target_id TEXT,created_at INTEGER,actor_id TEXT);CREATE TABLE support_cases(id TEXT,customer_id TEXT);CREATE TABLE payout_requests(id TEXT,worker_id TEXT);CREATE TABLE notification_reads(user_id TEXT PRIMARY KEY,last_id INTEGER);CREATE TABLE order_worker_handoffs(order_id TEXT,from_worker TEXT,to_worker TEXT,actor_id TEXT,created_at INTEGER);INSERT INTO payout_requests VALUES('mine','buyer'),('foreign','other');");
 sql.prepare("INSERT INTO orders VALUES(?,'buyer','worker','completed')").run(order);
 const ins=sql.prepare("INSERT INTO audit_events VALUES(?,?,?,1,'owner')");
 ins.run(1,'status:processing->completed',order);ins.run(2,'status:processing->secret',order);ins.run(3,'payout:paid','mine');ins.run(4,'payout:paid','foreign');
 const DB={prepare(q){return{bind(...args){return{async first(){return sql.prepare(q).get(...args)||null},async all(){return{results:sql.prepare(q).all(...args)}}}}}}};
 const d=await(await business({p:'/api/business/notifications',m:'GET',url:new URL('https://fixture.invalid'),user:{role:'customer',id:'buyer'},env:{DB}})).json();
 assert.deepEqual(d.items.map(x=>x.id),[3,1]);assert.equal(d.items[1].label,'Pesanan selesai');assert.equal(d.items[1].order_id,order);
 const {eventLabel}=await import('../v4/portal-customer-sync.mjs');assert.equal(eventLabel('status:processing->completed',{completed:'Selesai'}),'Selesai');
 }finally{sql.close();}
});
