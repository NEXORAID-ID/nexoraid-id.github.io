import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../v4/worker.mjs';

const origin='https://nexoraid.example';
const actor='123456789012345678';
const key='b'.repeat(64);
const headers={authorization:'Bearer '+key,'x-discord-guild-id':'1487728359482851348','x-discord-user-id':actor,'content-type':'application/json'};
const req=(path,method='GET',h=headers)=>new Request(origin+path,{method,headers:h,...(method==='POST'?{body:'{}'}:{})});
test('maintenance rejects authenticated bot mutation before any DB access',async()=>{
 let queries=0;
 const env={PUBLIC_ORIGIN:origin,NEXORAID_BOT_API_KEY:key,MAINTENANCE_MODE:'true',DB:{prepare(){queries++;throw Error('unexpected DB access');}}};
 for(const p of ['/api/bot/orders','/api/bot/orders/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/claim','/api/bot/orders/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/status','/api/bot/orders/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/evidence','/api/bot/orders/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/ticket']){
  assert.equal((await worker.fetch(req(p,'POST'),env)).status,503);
 }
 assert.equal(queries,0);
 assert.equal((await worker.fetch(req('/api/bot/orders','POST',{...headers,authorization:'Bearer invalid'}),env)).status,401);
 assert.equal(queries,0);
});
test('maintenance bot GET cannot provision unknown actor',async()=>{
 const sqls=[];
 const env={PUBLIC_ORIGIN:origin,NEXORAID_BOT_API_KEY:key,MAINTENANCE_MODE:'true',DB:{prepare(sql){sqls.push(sql);return {bind(){return this;},async first(){return null;}};}}};
 assert.equal((await worker.fetch(req('/api/bot/orders'),env)).status,401);
 assert.equal(sqls.length,1);
 assert.match(sqls[0],/^SELECT /);
});
test('maintenance browser writes fail before session or database access',async()=>{
 let queries=0;
 const env={PUBLIC_ORIGIN:origin,MAINTENANCE_MODE:'true',DB:{prepare(){queries++;throw Error('unexpected DB access');}}};
 const h={origin,'content-type':'application/json'};
 for(const p of ['/api/orders','/api/customer/checkout','/api/business/catalog','/api/team/role'])assert.equal((await worker.fetch(req(p,'POST',h),env)).status,503);
 assert.equal(queries,0);
});

// Exercise mutation routes at the Worker boundary. These requests must be
// denied before session lookup, role provisioning, payment or ticket writes.
const uatOrder='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const uatPaths=['/api/orders','/api/customer/checkout','/api/customer/cart','/api/team/role','/api/team/capacity','/api/team/seller-program','/api/team/seller-attributions','/api/team/seller-commission-review','/api/team/seller-ledger','/api/team/seller-payout-receipts','/api/team/seller-review/approve','/api/business/catalog','/api/business/suppliers','/api/business/investors','/api/orders/'+uatOrder+'/payment','/api/orders/'+uatOrder+'/assign','/api/orders/'+uatOrder+'/status','/api/orders/'+uatOrder+'/cancel','/api/orders/'+uatOrder+'/archive','/api/orders/'+uatOrder+'/done','/api/workspace/orders/'+uatOrder+'/completed-refund','/api/collaboration/orders/'+uatOrder+'/attachment/payment','/api/workspace/payouts'];
test('maintenance and origin fences reject mutation matrix before DB access',async t=>{
 let reads=0;const db={prepare(){reads++;throw Error('unexpected database access');}};
 for(const path of uatPaths)for(const method of ['POST','PUT','PATCH','DELETE'])for(const frozen of [true,false]){
  await t.test((frozen?'maintenance ':'wrong origin ')+method+' '+path,async()=>{const env={PUBLIC_ORIGIN:origin,MAINTENANCE_MODE:String(frozen),DB:db};const r=await worker.fetch(new Request(origin+path,{method,headers:{origin:frozen?origin:'https://untrusted.invalid','content-type':'application/json',cookie:'nexo_session='+'a'.repeat(72)},body:'{}'}),env);assert.equal(r.status,frozen?503:403);assert.equal(reads,0);});
 }
 t.diagnostic(JSON.stringify({mutation_fence_cases:uatPaths.length*8,database_accesses:reads,production_writes:0}));
});
