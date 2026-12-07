import test from 'node:test';import assert from 'node:assert/strict';
import {services} from '../services-data.js';import {estimateOrder} from '../v4/worker.mjs';import {normalizeCart} from '../v4/customer.mjs';
import {DatabaseSync} from 'node:sqlite';import {readFile,readdir} from 'node:fs/promises';
test('343 legacy and digital variants have distinct server-priced stable SKUs',()=>{
 const variants=services.filter(s=>s.parent_id);assert.equal(variants.length,343);
 for(const s of variants){const p=services.find(x=>x.id===s.parent_id);const [label,raw]=s.details[0];assert.ok(p.details.some(([k,v])=>k===label&&v===raw));const price=Number(raw.match(/^Rp([\d.]+)/)[1].replaceAll('.',''));assert.equal(estimateOrder(s.id,2).estimate,price*2);}
 assert.equal(estimateOrder('gta-rank-v-not-real',1),null);
 assert.equal(normalizeCart([{service_id:'gta-rank-v-100-rank',quantity:1,price:1}]),null);
 assert.equal(normalizeCart([{service_id:'gta-rank-v-100-rank',quantity:1,variant_id:'fake'}]),null);
 assert.equal(estimateOrder('rockstar-2fa-recovery',1).estimate,150000);
});
test('parent disabling blocks new variant orders in D1',async()=>{
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');const dir=new URL('../v4/migrations/',import.meta.url);for(const n of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort())db.exec(await readFile(new URL(n,dir),'utf8'));
 db.exec("INSERT INTO users(id,display_name,created_at) VALUES('o','owner',1),('c','customer',1); INSERT INTO catalog_overrides VALUES('gta-rank',NULL,0,0,'o',1)");
 assert.throws(()=>db.exec("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES('x','c','gta-rank-v-100-rank',1,'Rp12.999',1,1)"),/catalog_disabled/);db.close();
});

test('live parent details use current child price and omit disabled children',async()=>{
 const {mergeLiveCatalog}=await import('../live-catalog.js');const p=services.find(s=>s.id==='gta-rank'),children=services.filter(s=>s.parent_id===p.id);
 const v=children[0];const merged=mergeLiveCatalog([p,...children],{catalog_revision:1,services:[{id:p.id,price:'Mulai Rp10.000',enabled:true},{id:v.id,price:'Rp10.000',enabled:true}]});
 assert.equal(merged.length,2);assert.equal(merged[0].details[0][1],'Rp10.000');assert.ok(!merged[0].details.some(([k])=>k===children[1].details[0][0]));
});

test('free HyperBoostX remains a download; topup can request an admin quote',async()=>{
 const {safeBasket}=await import('../catalog.js');const {applyOverride}=await import('../v4/business.mjs');
 for(const id of ['hyperboostx']){
 const s=services.find(x=>x.id===id);assert.equal(s.orderable,false);assert.equal(estimateOrder(id,1),null);assert.equal(normalizeCart([{service_id:id,quantity:1}]),null);assert.deepEqual(safeBasket([{id,quantity:1}],services),[]);assert.equal(applyOverride(s,{amount:100,enabled:1,promo_percent:0}).price,s.price);}
 const topup=services.find(s=>s.id==='top-up-game');assert.equal(topup.request_only,true);assert.equal(estimateOrder(topup.id,1).estimate,null);assert.deepEqual(normalizeCart([{service_id:topup.id,quantity:1}]),[{service_id:topup.id,quantity:1}]);
 assert.equal(services.find(s=>s.id==='hyperboostx').download_url,'https://github.com/jxxzy/HyperBoostX/releases');
});

test('live rental catalog preserves public stock state without exposing private capacity',async()=>{const {mergeLiveCatalog}=await import('../live-catalog.js');const s=services.find(x=>x.id==='cherax-rental-standard');const response={catalog_revision:1,services:[{id:s.id,price:s.price,enabled:true,availability:'sold_out',reference:'private',units:10}]};const item=mergeLiveCatalog([s],response)[0];assert.equal(item.availability,'sold_out');assert.equal(item.reference,undefined);assert.equal(item.units,undefined);assert.throws(()=>mergeLiveCatalog([s],{...response,services:[...response.services,...response.services]}),/Duplicate/);assert.equal(mergeLiveCatalog([s],{catalog_revision:1,services:[{id:s.id,price:s.price,enabled:true}]})[0].availability,'unconfigured');});

test('production fallback never advertises confirmed rental capacity and preserves saved basket',async()=>{const {getLiveCatalog}=await import('../live-catalog.js');const {basketHasUnavailable,safeBasket,savedBasket,basketTotals,basketText}=await import('../catalog.js');const s=services.find(x=>x.id==='cherax-rental-standard'),other=services.find(x=>x.id==='optiwindows'),baseline=[s,other],saved=[{id:s.id,quantity:1},{id:other.id,quantity:1}],location={hostname:'nexoraid-id.github.io'};for(const fetcher of [async()=>{throw Error('offline');},async()=>Response.json({baseline:true,services:baseline}),async()=>Response.json({catalog_revision:1,services:[]})]){const result=await getLiveCatalog(baseline,location,fetcher);assert.equal(result.live,false);assert.equal(result.services[0].availability,'unconfigured');assert.equal(result.services[1].availability,undefined);assert.deepEqual(savedBasket(saved,result.services),saved);assert.deepEqual(safeBasket(saved,result.services),[saved[1]]);assert.equal(basketTotals(saved,result.services).total,150000);assert.doesNotMatch(basketText(saved,result.services),/Cherax/i);assert.equal(basketHasUnavailable(saved,result.services),true);}const live=await getLiveCatalog(baseline,location,async()=>Response.json({catalog_revision:1,services:[{...s,enabled:true,availability:'available'},{...other,enabled:true}]}));assert.equal(live.live,true);assert.equal(basketHasUnavailable(saved,live.services),false);assert.equal(s.availability,undefined);});


test('legacy heist family maps every purchasable login and mabar option to the exact server SKU',async()=>{const {orderPackageOptions}=await import('../catalog.js');const parent=services.find(s=>s.id==='gta-heist');const options=orderPackageOptions(parent,services);assert.equal(options.length,22);for(const o of options){assert.equal(o.id,o.serviceId);assert.equal(estimateOrder(o.id,1).estimate,o.amount);}assert.equal(options.find(o=>o.id==='gta-heist-login-40').amount,100000);assert.equal(options.find(o=>o.id==='gta-heist-mabar-40').amount,120000);const active=services.filter(s=>s.id!=='gta-heist-login-40');assert.ok(!orderPackageOptions(parent,active).some(o=>o.id==='gta-heist-login-40'));assert.deepEqual(orderPackageOptions(parent,[parent]),[]);});

test('published cross-edition NEXO SPARK catalog retains identical server price and platform details',()=>{
 const service=services.find(x=>x.id==='gta-nexo-spark');
 assert.ok(service);assert.match(service.desc,/Legacy\s*\/\s*Enhanced/i);
 assert.ok(service.details.some(([,v])=>typeof v==='string'&&/Legacy\s*\/\s*Enhanced.*Harga sama/i.test(v)));
 assert.equal(estimateOrder(service.id,1).estimate,14999);
 assert.equal(estimateOrder(service.id,2).estimate,29998);
});
