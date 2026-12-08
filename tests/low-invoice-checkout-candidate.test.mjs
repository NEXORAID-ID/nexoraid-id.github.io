import test from 'node:test';
import assert from 'node:assert/strict';
import {schema30Fixture,buildLowInvoiceD1Plan} from '../v4/candidates/low-invoice-d1-rehearsal.mjs';
import {createCheckout} from '../v4/customer.mjs';
import {registryProductApi} from '../v4/candidates/catalog-product-registry.mjs';
import {lowInvoiceReady} from '../v4/low-invoice-policy.mjs';
import {fixedInvoiceStatements} from '../v4/auto-fixed-invoice.mjs';
const owner={id:'111111111111111111',role:'owner'},buyer={id:'222222222222222222',role:'customer'},worker='333333333333333333';
function dbAdapter(sql){return {prepare(q){return {args:[],bind(...args){this.args=args;return this;},async first(){return sql.prepare(q).get(...this.args)||null;},async all(){return {results:sql.prepare(q).all(...this.args)};},async run(){return {meta:{changes:Number(sql.prepare(q).run(...this.args).changes)}};}};},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};}
test('low-priced catalog remains gated before schema and is payable after FK-safe rehearsal, one fee per cart',async()=>{
 const sql=schema30Fixture();try{
 for(const id of [owner.id,buyer.id,worker])sql.prepare('INSERT INTO users(id,display_name,role,created_at) VALUES(?,?,?,1)').run(id,'Fixture',id===worker?'worker':'customer');
 const DB=dbAdapter(sql),env={DB,PUBLIC_ORIGIN:'https://staging.invalid',CATALOG_PRODUCT_REGISTRY_CANDIDATE_ENABLED:'true',DIRECT_CHECKOUT_ENABLED:'true',OWNER_DISCORD_ID:owner.id};
 const product={service_id:'custom-cheap-fixture',name:'Low fixture',category:'software',description:'Synthetic test only',kind:'other',unit_amount:5000};
 const mutate=(action,product)=>registryProductApi({db:DB,user:owner,m:'POST',readBody:async()=>({action,product}),stamp:2});
 const publish=()=>mutate('publish',{service_id:product.service_id,expected_revision:1});
 assert.equal(await lowInvoiceReady(DB),false);assert.equal((await mutate('create',product)).status,200);assert.equal((await publish()).status,409);
 const plan=buildLowInvoiceD1Plan(sql);sql.exec('BEGIN');try{sql.exec(plan.sql);sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}
 assert.equal(await lowInvoiceReady(DB),true);assert.equal((await publish()).status,200);
 const second={...product,service_id:'custom-cheap-second',unit_amount:1000};assert.equal((await mutate('create',second)).status,200);assert.equal((await mutate('publish',{service_id:second.service_id,expected_revision:1})).status,200);
 const items=[{service_id:product.service_id,quantity:1},{service_id:second.service_id,quantity:1}],expectedPrices=[{service_id:product.service_id,unit_amount:5000},{service_id:second.service_id,unit_amount:1000}];
 const checkout=()=>createCheckout({env,user:buyer,items,key:'cheap-cart-fixture-01',expectedPrices});
 const first=await checkout();assert.equal(first.status,201);const receipt=await first.json();
 assert.equal(receipt.checkout_pricing.total,6500);assert.equal(receipt.checkout_pricing.service_fee,500);assert.equal(receipt.orders.filter(x=>x.service_fee===500).length,1);
 assert.equal(receipt.orders.reduce((a,b)=>a+b.invoice_amount,0),6500);assert.ok(receipt.orders.every(x=>x.direct_checkout===1));
 assert.equal((await checkout()).status,200);assert.equal(sql.prepare('SELECT COUNT(*) n FROM checkout_fee_charges').get().n,1);
 sql.prepare("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at) VALUES('auto-low',?,'optiwindows',1,'Fixture',2000,2,2)").run(buyer.id);
 await DB.batch([DB.prepare("UPDATE orders SET assigned_to=?,status='claimed',updated_at=3 WHERE id='auto-low'").bind(worker),...fixedInvoiceStatements(DB,{id:'auto-low',worker,owner:owner.id,time:3})]);
 assert.equal(sql.prepare("SELECT amount FROM order_finance WHERE order_id='auto-low'").get().amount,2000);
 assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{sql.close();}
});
