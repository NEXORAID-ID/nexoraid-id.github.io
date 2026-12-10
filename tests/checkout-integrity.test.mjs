import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import {createCheckout} from '../v4/customer.mjs';
const customer='444444444444444444',owner='111111111111111111';
async function fixture(maxSchema=Infinity){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 const dir=new URL('../v4/migrations/',import.meta.url);
 for(const name of (await readdir(dir)).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,4))<=maxSchema).sort())db.exec(await readFile(new URL(name,dir),'utf8'));
 // Migration 0026 already creates customer_cart_drafts; do not apply the historical candidate twice.
 for(const id of [customer,owner])db.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,1)').run(id,id);
 let beforeBatch;
 const DB={prepare(sql){return {args:[],bind(...args){this.args=args;return this;},async first(){return db.prepare(sql).get(...this.args)||null;},async all(){return {results:db.prepare(sql).all(...this.args)};},execute(){return {meta:{changes:Number(db.prepare(sql).run(...this.args).changes)}};}};},async batch(statements){if(beforeBatch){const f=beforeBatch;beforeBatch=null;f();}db.exec('BEGIN');try{const out=statements.map(s=>s.execute());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}};
 const env={DB,DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture',DISCORD_MEMBERSHIP_FETCH:async()=>Response.json({user:{id:customer},roles:[]})};
 const items=[{service_id:'optiwindows',quantity:2}];
 const call=(key,opts={})=>createCheckout({env,user:{id:customer},items,key,...opts});
 return {db,call,env,items,hook:f=>{beforeBatch=f;}};
}
test('shared namespace: simultaneous cart/single retry creates one order and one outbox',async()=>{
 const f=await fixture();try{
 const responses=await Promise.all([f.call('shared-request-0001',{single:true}),f.call('shared-request-0001')]);
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,201]);
 const [a,b]=await Promise.all(responses.map(r=>r.json()));assert.equal(a.order.id,b.orders[0].id);
 for(const table of ['orders','checkout_groups','checkout_items','web_ticket_outbox','audit_events'])assert.equal(f.db.prepare('SELECT count(*) n FROM '+table).get().n,1);
 assert.equal((await f.call('shared-request-0001',{items:[{service_id:'optiwindows',quantity:1}]})).status,409);
 }finally{f.db.close();}
});
test('price snapshot uses override at batch time and replay retains original price',async()=>{
 const f=await fixture();try{
 f.hook(()=>f.db.prepare('INSERT INTO catalog_overrides VALUES(?,?,?,?,?,?)').run('optiwindows',123456,1,25,owner,1));
 const r=await f.call('atomic-price-0001',{single:true});assert.equal(r.status,201);const a=(await r.json()).order;
 assert.equal(a.estimate,185184);assert.equal(a.catalog_price,'Rp92.592');
 f.db.exec("UPDATE catalog_overrides SET amount=100000 WHERE service_id='optiwindows'");
 const b=(await (await f.call('atomic-price-0001')).json()).orders[0];assert.equal(b.estimate,a.estimate);assert.equal(b.catalog_price,a.catalog_price);
 const next=(await (await f.call('atomic-price-0002',{single:true})).json()).order;assert.equal(next.estimate,150000);
 }finally{f.db.close();}
});
test('quota and disabled catalog roll back entire group including audit and ticket outbox',async()=>{
 const f=await fixture();try{
 const key='disabled-cart-0001';f.hook(()=>f.db.prepare('INSERT INTO catalog_overrides VALUES(?,?,?,?,?,?)').run('optiwindows',150000,0,0,owner,1));
 const cart=[{service_id:'gta-heist',quantity:1},...f.items];assert.equal((await f.call(key,{items:cart})).status,409);
 for(const table of ['orders','checkout_groups','checkout_items','web_ticket_outbox','audit_events'])assert.equal(f.db.prepare('SELECT count(*) n FROM '+table).get().n,0);
 f.db.exec("UPDATE catalog_overrides SET enabled=1");
 for(let i=0;i<4;i++)assert.equal((await f.call('quota-request-000'+i,{single:true})).status,201);
 assert.equal((await f.call('quota-cart-00001',{items:cart})).status,429);
 assert.equal((await f.call('quota-request-0000')).status,200);
 assert.equal((await f.call('quota-request-0005',{single:true})).status,201);
 assert.equal((await f.call('quota-request-0006',{single:true})).status,429);
 assert.equal(f.db.prepare('SELECT count(*) n FROM orders').get().n,5);
 }finally{f.db.close();}
});

test('nonmember and unavailable Discord membership can checkout; outbox and replay remain atomic',async()=>{
 const f=await fixture();try{
 let lookups=0;f.env.DISCORD_MEMBERSHIP_FETCH=async()=>{lookups++;return Response.json({code:10007},{status:404});};
 const r=await f.call('nonmember-request-0001');assert.equal(r.status,201);const a=await r.json();
 f.env.DISCORD_MEMBERSHIP_FETCH=async()=>{lookups++;throw Error('unavailable');};
 const replay=await f.call('nonmember-request-0001',{single:true});assert.equal(replay.status,200);assert.equal((await replay.json()).order.id,a.orders[0].id);
 assert.equal((await f.call('nonmember-request-0002',{single:true})).status,201);
 assert.equal(lookups,0);assert.equal(f.db.prepare('SELECT COUNT(*) n FROM orders').get().n,2);
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM web_ticket_outbox WHERE delivered_at IS NULL').get().n,2);
 }finally{f.db.close();}
});

test('shared cart checkout rejects a concurrent revision edit before creating any records',async()=>{
 const f=await fixture();try{
  Object.assign(f.env,{PUBLIC_ORIGIN:'https://staging.invalid',SHARED_CART_CANDIDATE:'true'});
  const rev=crypto.randomUUID(),next=crypto.randomUUID();
  f.db.prepare('INSERT INTO customer_cart_drafts VALUES(?,?,?,?)').run(customer,rev,JSON.stringify(f.items),1);
  f.hook(()=>f.db.prepare('UPDATE customer_cart_drafts SET revision=?,items=? WHERE user_id=?').run(next,JSON.stringify([{service_id:'optiwindows',quantity:1}]),customer));
  const stale=await f.call(rev,{cartRevision:rev});assert.equal(stale.status,409);assert.match((await stale.json()).error,/Keranjang akun berubah/);
  for(const table of ['orders','checkout_groups','checkout_items','web_ticket_outbox','audit_events'])assert.equal(f.db.prepare('SELECT count(*) n FROM '+table).get().n,0);
  assert.equal((await f.call(next,{cartRevision:next})).status,409,'same revision with wrong item snapshot');
  assert.equal((await f.call(next,{cartRevision:rev})).status,400,'revision must equal request key');
  assert.equal((await f.call(next,{cartRevision:next,items:[{service_id:'optiwindows',quantity:1}]})).status,201);
 }finally{f.db.close();}
});
test('shared checkout remains idempotent after cart is cleared, cannot use another account revision',async()=>{
 const f=await fixture();try{
  Object.assign(f.env,{PUBLIC_ORIGIN:'https://staging.invalid',SHARED_CART_CANDIDATE:'true'});
  const rev=crypto.randomUUID(),foreign=crypto.randomUUID();
  f.db.prepare('INSERT INTO customer_cart_drafts VALUES(?,?,?,?)').run(owner,foreign,JSON.stringify(f.items),1);
  assert.equal((await f.call(foreign,{cartRevision:foreign})).status,409);
  f.db.prepare('INSERT INTO customer_cart_drafts VALUES(?,?,?,?)').run(customer,rev,JSON.stringify(f.items),1);
  const attempts=await Promise.all([f.call(rev,{cartRevision:rev}),f.call(rev,{cartRevision:rev})]);
  assert.deepEqual(attempts.map(r=>r.status).sort(),[200,201]);
  const receipts=await Promise.all(attempts.map(r=>r.json()));assert.equal(receipts[0].orders[0].id,receipts[1].orders[0].id);
  f.db.prepare("UPDATE customer_cart_drafts SET revision=?,items='[]' WHERE user_id=?").run(crypto.randomUUID(),customer);
  const replay=await f.call(rev,{cartRevision:rev});assert.equal(replay.status,200);assert.equal((await replay.json()).orders[0].id,receipts[0].orders[0].id);
  assert.equal(f.db.prepare('SELECT count(*) n FROM orders').get().n,1);
  f.env.SHARED_CART_CANDIDATE='false';
  assert.equal((await f.call(crypto.randomUUID(),{cartRevision:crypto.randomUUID()})).status,400);
  const disabled=crypto.randomUUID();assert.equal((await f.call(disabled,{cartRevision:disabled})).status,503);
  assert.equal((await f.call(rev,{cartRevision:rev})).status,200);
  assert.equal((await f.call('independent-checkout-0001')).status,201);
 }finally{f.db.close();}
});

test('historical retired SKU can replay but cannot create a new checkout',async()=>{
 const retired=[{service_id:'retired-sku-fixture',quantity:2}],signature=JSON.stringify(retired);
 const key='historical-request-0001';
 const row={id:'historical-order',...retired[0],estimate:20000,catalog_price:'Rp10.000',status:'completed',service_fee:0};
 let corrupt=false,batches=0;
 const DB={prepare(sql){return {bind(...args){return {async first(){
  if(sql.includes('FROM checkout_groups'))return args[0]===customer&&args[1]===key?{id:'historical-group',signature}:null;
  if(sql.includes('FROM orders o'))return null;
  throw Error('Unexpected query');
 },async all(){
  assert.match(sql,/JOIN checkout_items/);
  assert.deepEqual(args,['historical-group',customer]);
  return {results:[corrupt?{...row,quantity:3}:row]};
 }}}}},async batch(){batches++;throw Error('Unexpected write');}};
 const env={DB};
 const call=(request,items=retired,opts={})=>createCheckout({env,user:{id:customer},items,key:request,...opts});
 const replay=await call(key);assert.equal(replay.status,200);assert.deepEqual((await replay.json()).orders,[row]);
 const single=await call(key,retired,{single:true});assert.equal(single.status,200);assert.deepEqual((await single.json()).order,row);
 assert.equal((await call('new-retired-request-01')).status,400);
 assert.equal((await call(key,[{...retired[0],quantity:1}])).status,409);
 corrupt=true;await assert.rejects(call(key),/checkout_integrity/);
 assert.equal(batches,0);
});

test('price confirmation is evaluated atomically with order creation; replay ignores later prices',async()=>{
 const f=await fixture();try{
 const prices=[{service_id:'optiwindows',unit_amount:100000}];
 f.db.prepare('INSERT INTO catalog_overrides VALUES(?,?,?,?,?,?)').run('optiwindows',100000,1,0,owner,1);
 f.hook(()=>f.db.exec("UPDATE catalog_overrides SET amount=120000 WHERE service_id='optiwindows'"));
 const stale=await f.call('price-guard-request-0001',{expectedPrices:prices});
 assert.equal(stale.status,409);assert.match((await stale.json()).error,/Harga atau katalog berubah/);
 for(const table of ['orders','checkout_groups','checkout_items','web_ticket_outbox','audit_events'])assert.equal(f.db.prepare('SELECT count(*) n FROM '+table).get().n,0);
 const valid=[{service_id:'optiwindows',unit_amount:120000}];
 const r=await f.call('price-guard-request-0001',{expectedPrices:valid});assert.equal(r.status,201);const a=await r.json();assert.equal(a.orders[0].estimate,240000);
 f.db.exec("UPDATE catalog_overrides SET amount=130000 WHERE service_id='optiwindows'");
 const replay=await f.call('price-guard-request-0001',{expectedPrices:prices});assert.equal(replay.status,200);assert.equal((await replay.json()).orders[0].id,a.orders[0].id);
 for(const invalid of [[],[{service_id:'wrong',unit_amount:120000}],[{service_id:'optiwindows',unit_amount:-1}],[{service_id:'optiwindows',unit_amount:'120000'}]])assert.equal((await f.call('price-guard-request-0002',{expectedPrices:invalid})).status,400);
 }finally{f.db.close();}
});
test('recovery-only returns matching committed receipt but can never create new orders',async()=>{
 const f=await fixture();try{
 const key='recovery-only-request-01';const missing=await f.call(key,{recoveryOnly:true});assert.equal(missing.status,404);
 for(const table of ['orders','checkout_groups','checkout_items','web_ticket_outbox','audit_events'])assert.equal(f.db.prepare('SELECT count(*) n FROM '+table).get().n,0);
 assert.equal((await f.call(key,{recoveryOnly:'true'})).status,400);
 assert.equal((await f.call(key,{recoveryOnly:true,single:true})).status,404);
 for(const table of ['orders','checkout_groups','checkout_items','web_ticket_outbox','audit_events'])assert.equal(f.db.prepare('SELECT count(*) n FROM '+table).get().n,0);
 const created=await f.call(key);assert.equal(created.status,201);const a=await created.json();
 const replay=await f.call(key,{recoveryOnly:true});assert.equal(replay.status,200);assert.equal((await replay.json()).orders[0].id,a.orders[0].id);
 const single=await f.call(key,{recoveryOnly:true,single:true});assert.equal(single.status,200);assert.equal((await single.json()).order.id,a.orders[0].id);
 assert.equal((await f.call(key,{recoveryOnly:true,items:[{service_id:'optiwindows',quantity:1}]})).status,409);
 assert.equal(f.db.prepare('SELECT count(*) n FROM orders').get().n,1);
 }finally{f.db.close();}
});

test('replay fails closed on a same-length mismatched persisted projection',async()=>{
 const f=await fixture();try{
  const key='corrupt-replay-0001';assert.equal((await f.call(key)).status,201);
  const original=f.env.DB.prepare;
  f.env.DB.prepare=function(q){
   const stmt=original.call(this,q);
   if(q.includes('JOIN checkout_items i ON i.order_id=o.id')){
    const all=stmt.all;
    stmt.all=async function(){const {results}=await all.call(this);return {results:results.map(row=>({...row,quantity:row.quantity+1}))};};
   }
   return stmt;
  };
  await assert.rejects(()=>f.call(key),/checkout_integrity/);
  f.env.DB.prepare=original;
  assert.equal((await f.call(key)).status,200);
  for(const table of ['orders','checkout_groups','checkout_items','web_ticket_outbox','audit_events'])assert.equal(f.db.prepare('SELECT count(*) n FROM '+table).get().n,1);
 }finally{f.db.close();}
});


test('WEB-246/247 schema 37 upgrade permits exact full refund before assignment',async()=>{
 const f=await fixture(36);try{
 Object.assign(f.env,{DIRECT_CHECKOUT_ENABLED:'true',OWNER_DISCORD_ID:owner});
 const created=await f.call('paid-requested-refund-fixture',{single:true});assert.equal(created.status,201);
 const {order}=await created.json(),id=order.id,amount=order.invoice_amount;
 assert.ok(amount>0);
 f.db.prepare("INSERT INTO order_attachments VALUES(?,?,?,'payment','image/png',?,1)").run('attachment-fixture',id,customer,Buffer.alloc(16));
 f.db.prepare("INSERT INTO payment_claims VALUES(?,?,?,?,2)").run(id,customer,'proof:'+'a'.repeat(64),amount);
 f.db.prepare("INSERT INTO order_receipts VALUES(?,?,?,?,?,3)").run('receipt-fixture',id,amount,'bank-fixture-payment',owner);
 assert.equal(f.db.prepare('SELECT state FROM order_finance WHERE order_id=?').get(id).state,'paid');
 assert.equal(f.db.prepare('SELECT status FROM orders WHERE id=?').get(id).status,'requested');
 const refund=f.db.prepare('INSERT INTO order_refunds VALUES(?,?,?,?,?)');
 assert.throws(()=>refund.run(id,amount,'bank-fixture-refund',owner,4),/refund_not_allowed/);
 const tables=['orders','order_finance','order_receipts','order_attachments','payment_claims','audit_events','web_ticket_outbox','checkout_fee_charges','cash_movements'];
 const before=Object.fromEntries(tables.map(n=>[n,f.db.prepare('SELECT * FROM '+n).all()]));
 f.db.exec(await readFile(new URL('../v4/migrations/0037_payment_recovery.sql',import.meta.url),'utf8'));
 for(const n of tables)assert.deepEqual(f.db.prepare('SELECT * FROM '+n).all(),before[n],n);
 assert.deepEqual(f.db.prepare('PRAGMA foreign_key_check').all(),[]);
 assert.throws(()=>refund.run(id,amount-1,'bank-fixture-refund',owner,4),/refund_not_allowed/);
 refund.run(id,amount,'bank-fixture-refund',owner,4);
 assert.equal(f.db.prepare('SELECT status FROM orders WHERE id=?').get(id).status,'cancelled');
 assert.throws(()=>refund.run(id,amount,'bank-fixture-refund-second',owner,5));
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM order_refunds WHERE order_id=?').get(id).n,1);
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM all_order_settlements WHERE order_id=?').get(id).n,0);
 assert.equal(f.db.prepare("SELECT COALESCE(SUM(delta),0) n FROM cash_movements WHERE reference IN ('bank-fixture-payment','bank-fixture-refund')").get().n,0);
 }finally{f.db.close();}
});

test('WEB-191/192/193: oversized fixed total or fee overflow rolls back orders, outbox, fees and group',async()=>{
 const f=await fixture();try{
 Object.assign(f.env,{DIRECT_CHECKOUT_ENABLED:'true',OWNER_DISCORD_ID:owner});
 f.db.prepare('INSERT INTO catalog_overrides VALUES(?,?,?,?,?,?)').run('optiwindows',600000000,1,0,owner,1);
 assert.equal((await f.call('overflow-checkout-0001',{single:true})).status,409);
 f.db.exec("UPDATE catalog_overrides SET amount=999999999 WHERE service_id='optiwindows'");
 assert.equal((await f.call('overflow-checkout-0002',{items:[{service_id:'optiwindows',quantity:1}]})).status,409);
 for(const table of ['orders','checkout_groups','checkout_items','web_ticket_outbox','checkout_fee_charges','order_finance'])assert.equal(f.db.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
 // Fee goes to the other payable SKU; a valid high-value non-anchor is payable.
 const result=await f.call('overflow-checkout-0003',{items:[{service_id:'optiwindows',quantity:1},{service_id:'gta-heist-login-1',quantity:1}]});
 assert.equal(result.status,201);
 const {orders}=await result.json();
 assert.equal(orders.find(o=>o.service_id==='optiwindows').invoice_amount,999999999);
 assert.equal(orders.reduce((n,o)=>n+o.service_fee,0),500);
 }finally{f.db.close();}
});

test('WEB-115/251 schema 37 payment correction preserves rejected evidence and retains a hard bound',async()=>{
 const f=await fixture(36);try{
 Object.assign(f.env,{DIRECT_CHECKOUT_ENABLED:'true',OWNER_DISCORD_ID:owner});
 const {order}=await(await f.call('proof-retry-fixture-0001',{single:true})).json();
 const db=f.db,insert=db.prepare("INSERT INTO order_attachments VALUES(?,?,?,'payment','image/png',?,?)");
 for(let i=0;i<3;i++)insert.run('proof-'+i,order.id,customer,Buffer.alloc(16),i+1);
 assert.throws(()=>insert.run('proof-four',order.id,customer,Buffer.alloc(16),4),/attachment_quota/);
 const original=db.prepare('SELECT * FROM order_attachments ORDER BY id').all();
 db.exec(await readFile(new URL('../v4/migrations/0037_payment_recovery.sql',import.meta.url),'utf8'));
 assert.deepEqual(db.prepare('SELECT * FROM order_attachments ORDER BY id').all(),original);
 assert.throws(()=>insert.run('proof-four',order.id,customer,Buffer.alloc(16),4),/attachment_quota/);
 const claim=db.prepare('INSERT INTO payment_claims VALUES(?,?,?,?,?)');
 claim.run(order.id,customer,'proof:'+'b'.repeat(64),order.invoice_amount,4);
 db.prepare('INSERT INTO rejected_payment_claims SELECT ?,order_id,amount,reference,submitted_at,?,?,? FROM payment_claims WHERE order_id=?').run('rejected','fixture rejection',owner,5,order.id);
 db.prepare('DELETE FROM payment_claims WHERE order_id=?').run(order.id);
 insert.run('proof-four',order.id,customer,Buffer.alloc(16),6);
 assert.throws(()=>insert.run('proof-five',order.id,customer,Buffer.alloc(16),7),/attachment_quota/);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM order_attachments').get().n,4);
 const rejected=db.prepare('INSERT INTO rejected_payment_claims VALUES(?,?,?,?,?,?,?,?)');
 for(let i=0;i<25;i++)rejected.run('extra-reject-'+i,order.id,order.invoice_amount,'fixture-reference-'+i,10+i,'fixture rejection',owner,11+i);
 for(let i=4;i<20;i++)insert.run('extra-proof-'+i,order.id,customer,Buffer.alloc(16),100+i);
 assert.throws(()=>insert.run('proof-21',order.id,customer,Buffer.alloc(16),150),/attachment_quota/);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM order_attachments').get().n,20);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{f.db.close();}
});
