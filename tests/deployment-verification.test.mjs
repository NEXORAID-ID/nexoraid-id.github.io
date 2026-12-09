import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyMigrationHistory,readAppliedHistory,verifyReleaseHealth,verifyReleasePolicies,validateProductionTarget,requireProductionOrigin,PRODUCTION_ORIGIN,requireExplicitMaintenance,requirePublicLaunchPolicies} from '../v4/scripts/deployment-verification.mjs';
const files=['0001_initial.sql','0002_finance.sql','0003_settlement.sql'];
test('exact migration inventory, sorted canonically',()=>{
 assert.equal(verifyMigrationHistory(files,[...files].reverse()),3);
});
test('missing, extra, renamed or duplicate migrations fail closed',()=>{
 for(const actual of [files.slice(0,2),[...files,'0004_other.sql'],[files[0],'0002_other.sql',files[2]],[files[0],files[1],files[1]]])
  assert.throws(()=>verifyMigrationHistory(files,actual),/does not exactly match/);
});
test('local sequence starts at one and rejects gaps, duplicates and malformed names',()=>{
 for(const local of [files.slice(1),[files[0],files[2]],[...files,'0003_duplicate.sql']])
  assert.throws(()=>verifyMigrationHistory(local,local),/contiguous/);
 assert.throws(()=>verifyMigrationHistory([],[]),/Invalid/);
 assert.throws(()=>verifyMigrationHistory(['secret\n'],[]),/Invalid/);
});
test('remote response must be a single successful query with results',()=>{
 assert.deepEqual(readAppliedHistory([{success:true,results:files.map(name=>({name}))}]),files);
 for(const data of [null,[],[{success:false,results:[]}],[{success:true}], [{success:true,results:[]},{success:true,results:[]}]])
  assert.throws(()=>readAppliedHistory(data),/unavailable/);
 assert.throws(()=>verifyMigrationHistory(files,readAppliedHistory([{success:true,results:[null]}])),/Invalid/);
});
const sha='a'.repeat(40);
const health={status:'ok',release:sha,database_configured:true,database_ready:true,login_configured:true,schema:18,maintenance:false};
test('release health distinguishes maintenance from public launch',()=>{
 assert.deepEqual(verifyReleaseHealth(health,sha),{runtime_schema:18,maintenance:false,public_ready:true});
 assert.equal(verifyReleaseHealth({...health,maintenance:true},sha).public_ready,false);
});
test('release health rejects wrong SHA, wrong types and degraded readiness',()=>{
 for(const patch of [{release:'b'.repeat(40)},{database_ready:false},{database_configured:false},{login_configured:1},{schema:undefined},{schema:'18'},{schema:17},{maintenance:undefined},{status:'degraded'}])
  assert.throws(()=>verifyReleaseHealth({...health,...patch},sha),/mismatch/);
 assert.throws(()=>verifyReleaseHealth(health,undefined),/SHA required/);
});

test('production target and probe origin fail closed on staging, redirects and malformed identity',()=>{
 const id='12345678-1234-1234-1234-123456789abc';
 const target={binding:'DB',database_name:'nexoraid-v4',database_id:id};
 const config={name:'nexoraid-v4',vars:{PUBLIC_ORIGIN:PRODUCTION_ORIGIN},d1_databases:[target]};
 assert.equal(validateProductionTarget(config),id);
 assert.equal(requireProductionOrigin(PRODUCTION_ORIGIN),PRODUCTION_ORIGIN);
 for(const origin of [undefined,'https://nexoraid-v4-staging.example.com',PRODUCTION_ORIGIN+'/','https://nexoraid-v4.nexoraid.workers.dev.evil.example']){
  assert.throws(()=>requireProductionOrigin(origin),/Unexpected production origin/);
 }
 for(const patch of [{name:'nexoraid-v4-staging'},{vars:{PUBLIC_ORIGIN:'https://other.example'}},{d1_databases:[target,target]},{d1_databases:[{...target,database_name:'staging'}]},{d1_databases:[{...target,database_id:'-'.repeat(36)}]}]){
  assert.throws(()=>validateProductionTarget({...config,...patch}),/Unexpected production target/);
 }
});

test('production rollout verifies both live policies exactly, including rollback',()=>{const vars={WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true',AUTO_FIXED_INVOICE_ENABLED:'true'};const live={random_assignment_exclusive:true,auto_fixed_invoice:true,direct_checkout:false};assert.deepEqual(verifyReleasePolicies(live,vars),live);assert.throws(()=>verifyReleasePolicies({...live,auto_fixed_invoice:false},vars),/auto_fixed_invoice/);assert.throws(()=>verifyReleasePolicies({},vars),/random_assignment_exclusive/);assert.deepEqual(verifyReleasePolicies({random_assignment_exclusive:false,auto_fixed_invoice:false,direct_checkout:false},{WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'false',AUTO_FIXED_INVOICE_ENABLED:'false'}),{random_assignment_exclusive:false,auto_fixed_invoice:false,direct_checkout:false});});

test('shared cart rollout checks live flag without weakening direct checkout verification',()=>{const vars={WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true',AUTO_FIXED_INVOICE_ENABLED:'true',DIRECT_CHECKOUT_ENABLED:'true',SHARED_CART_ENABLED:'true'};const live={random_assignment_exclusive:true,auto_fixed_invoice:true,direct_checkout:true,shared_cart:true};assert.deepEqual(verifyReleasePolicies(live,vars),live);assert.throws(()=>verifyReleasePolicies({...live,shared_cart:false},vars),/shared_cart/);assert.throws(()=>verifyReleasePolicies({...live,direct_checkout:false},vars),/direct_checkout/);});

test('dedicated Fresh Start name still requires a distinct live-binding gate',()=>{const id='12345678-1234-1234-1234-123456789abc';const c={name:'nexoraid-v4',vars:{PUBLIC_ORIGIN:PRODUCTION_ORIGIN},d1_databases:[{binding:'DB',database_name:'nexoraid-v4-fresh-20261201',database_id:id}]};assert.equal(validateProductionTarget(c),id);assert.throws(()=>validateProductionTarget({...c,d1_databases:[{...c.d1_databases[0],database_name:'nexoraid-v4-staging'}]}),/Unexpected/);});

test('production maintenance must be explicit; missing or malformed values cannot reopen the site',()=>{
 assert.equal(requireExplicitMaintenance('true'),true);
 assert.equal(requireExplicitMaintenance('false'),false);
 for(const x of [undefined,null,'','TRUE','False','0','1',' true','false ',false,true,0,1,{}])assert.throws(()=>requireExplicitMaintenance(x),/Explicit MAINTENANCE_MODE/);
});

test('public launch requires all canonical business policies rather than merely matching disabled live flags',()=>{
 const ready={MAINTENANCE_MODE:'false',WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true',AUTO_FIXED_INVOICE_ENABLED:'true',DIRECT_CHECKOUT_ENABLED:'true',SHARED_CART_ENABLED:'true'};
 assert.equal(requirePublicLaunchPolicies(ready),true);
 for(const key of Object.keys(ready).filter(k=>k!=='MAINTENANCE_MODE'))for(const value of ['false','',undefined,true])assert.throws(()=>requirePublicLaunchPolicies({...ready,[key]:value}),/Public launch requires/);
 assert.equal(requirePublicLaunchPolicies({MAINTENANCE_MODE:'true'}),false);
 assert.throws(()=>requirePublicLaunchPolicies({}),/Explicit MAINTENANCE_MODE/);
});

 test('schema 29 rollout checks exact Seller finance activation and never opens with it disabled',()=>{const vars={MAINTENANCE_MODE:'false',WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true',AUTO_FIXED_INVOICE_ENABLED:'true',DIRECT_CHECKOUT_ENABLED:'true',SHARED_CART_ENABLED:'true',SELLER_FINANCE_ENABLED:'true'},live={random_assignment_exclusive:true,auto_fixed_invoice:true,direct_checkout:true,shared_cart:true,seller_finance_enabled:true};assert.equal(requirePublicLaunchPolicies(vars),true);assert.throws(()=>requirePublicLaunchPolicies({...vars,SELLER_FINANCE_ENABLED:'false'}),/Public launch requires/);assert.deepEqual(verifyReleasePolicies(live,vars),live);assert.throws(()=>verifyReleasePolicies({...live,seller_finance_enabled:false},vars),/seller_finance_enabled/);});

import {verifyPortalResponse} from '../v4/scripts/deployment-verification.mjs';
test('anonymous portal verification enforces maintenance redirect and public HTML independently',()=>{
 const redirect=new Response(null,{status:303,headers:{location:'/login.html','cache-control':'no-store'}});
 const html=new Response('<html></html>',{status:200,headers:{'content-type':'text/html'}});
 assert.doesNotThrow(()=>verifyPortalResponse(redirect,true));
 assert.doesNotThrow(()=>verifyPortalResponse(html,false));
 assert.throws(()=>verifyPortalResponse(html,true),/maintenance portal redirect/);
 assert.throws(()=>verifyPortalResponse(redirect,false),/public portal HTML/);
 for(const location of ['/','https://evil.example/login.html',null])assert.throws(()=>verifyPortalResponse(new Response(null,{status:303,headers:{location,'cache-control':'no-store'}}),true),/maintenance portal redirect/);
 assert.throws(()=>verifyPortalResponse(new Response(null,{status:303,headers:{location:'/login.html'}}),true),/maintenance portal redirect/);
 assert.throws(()=>verifyPortalResponse(new Response('{}',{status:200,headers:{'content-type':'application/json'}}),false),/public portal HTML/);
});

import {readProductionD1} from '../v4/scripts/deployment-verification.mjs';
test('read-only provider inventory retries transient responses, keeps exact target and rejects mutations',async()=>{
 const config={name:'nexoraid-v4',vars:{PUBLIC_ORIGIN:PRODUCTION_ORIGIN},d1_databases:[{binding:'DB',database_name:'nexoraid-v4',database_id:'12345678-1234-1234-1234-123456789abc'}]};
 const env={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_API_TOKEN:'synthetic-private-token'};
 let calls=0;const opts={env,sleep:async()=>{},fetcher:async(url,o)=>{calls++;assert.match(url,/\/d1\/database\/12345678-1234-1234-1234-123456789abc\/query$/);assert.equal(o.redirect,'error');assert.deepEqual(JSON.parse(o.body),{sql:'SELECT name FROM d1_migrations ORDER BY name'});return calls===1?new Response('{}',{status:503}):Response.json({success:true,result:[{success:true,results:files.map(name=>({name}))}]});}};
 assert.deepEqual(readAppliedHistory(await readProductionD1(config,'SELECT name FROM d1_migrations ORDER BY name',opts)),files);assert.equal(calls,2);
 for(const sql of ['DELETE FROM orders','SELECT 1; DELETE FROM orders'])await assert.rejects(readProductionD1(config,sql,opts),/D1_READ_QUERY_REJECTED/);
 assert.equal(calls,2);
 const denied={...opts,fetcher:async()=>Response.json({success:false,errors:[{code:10000,message:'synthetic-private-token'}]},{status:403})};
 await assert.rejects(readProductionD1(config,'SELECT 1',denied),e=>e.message==='D1_READ_HTTP_403_CF_10000');
 const invalid={...opts,fetcher:async()=>Response.json({success:true,result:[{success:false,results:[]}]})};
 await assert.rejects(readProductionD1(config,'SELECT 1',invalid),/D1_READ_INVALID_RESULT/);
});

import {probeProductionD1,classifyD1Failure} from '../v4/scripts/deployment-verification.mjs';
test('D1 baseline probe distinguishes storage failure from migration schema and preserves error privacy',async()=>{
 const config={name:'nexoraid-v4',vars:{PUBLIC_ORIGIN:PRODUCTION_ORIGIN},d1_databases:[{binding:'DB',database_name:'nexoraid-v4',database_id:'12345678-1234-1234-1234-123456789abc'}]};
 const env={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_API_TOKEN:'synthetic-private-token'};
 let calls=0;const opts={env,sleep:async()=>{},fetcher:async(url,o)=>{calls++;assert.deepEqual(JSON.parse(o.body),{sql:'SELECT 1 AS probe'});return calls===1?Response.json({success:false,errors:[{code:7500,message:'database is locked; private details'}]},{status:400}):Response.json({success:true,result:[{success:true,results:[{probe:1}]}]});}};
 await probeProductionD1(config,opts);assert.equal(calls,2);
 await assert.rejects(probeProductionD1(config,{...opts,fetcher:async()=>Response.json({success:false,errors:[{code:7500,message:'no such table: private_table'}]},{status:400})}),e=>e.message==='D1_BASELINE_PROBE_FAILED_D1_READ_HTTP_400_CF_7500_SCHEMA_MISMATCH');
 assert.equal(classifyD1Failure({errors:[{message:'database disk image is malformed private data'}]}),'STORAGE_CORRUPTION_REPORTED');
 assert.equal(classifyD1Failure({errors:[{message:'synthetic-private-token'}]}),'UNCLASSIFIED');
});

test('provider daily read limit is classified separately from storage errors',()=>{assert.equal(classifyD1Failure({errors:[{code:7500,message:"Your account has exceeded D1's free tier daily row read limit. Upgrade to a paid plan or wait until tomorrow."}]}),'DAILY_QUOTA_EXHAUSTED');});

import {verifyBridgeCredentialIsolation} from '../v4/scripts/deployment-verification.mjs';
test('current bridge negative probes are scoped and fail closed without claiming rotation',async()=>{
 const actorKey='a'.repeat(64),machineKey='b'.repeat(64),ownerId='100000000000000001',calls=[];
 const fixture={origin:PRODUCTION_ORIGIN,actorKey,machineKey,ownerId,fetcher:async(url,options)=>{
  calls.push({url,options});
  const h=options.headers,machine=url.endsWith('/ticket-queue'),key=machine?machineKey:actorKey;
  return {status:h.authorization!=='Bearer '+key?401:h['x-discord-guild-id']!=='1487728359482851348'||machine&&h['x-discord-user-id']?403:200};
 }};
 const result=await verifyBridgeCredentialIsolation(fixture);
 assert.equal(result.checks,9);assert.equal(result.ok,true);assert.equal(result.read_only,true);assert.equal(result.rotation_verified,false);
 assert.ok(calls.every(c=>c.options.redirect==='error'&&(c.options.method==='GET'&&c.url.endsWith('/orders?probe=1')||c.options.method==='POST'&&c.url.endsWith('/ticket-queue')&&JSON.parse(c.options.body).action==='health')));
 assert.ok(!JSON.stringify(result).includes(actorKey)&&!JSON.stringify(result).includes(machineKey));
 await assert.rejects(()=>verifyBridgeCredentialIsolation({...fixture,fetcher:async()=>({status:200})}),/BRIDGE_NEGATIVE_STATUS_actor_missing/);
 await assert.rejects(()=>verifyBridgeCredentialIsolation({...fixture,fetcher:async()=>{throw Error(actorKey)}}),/BRIDGE_NEGATIVE_TRANSPORT_actor_missing/);
 await assert.rejects(()=>verifyBridgeCredentialIsolation({...fixture,machineKey:actorKey}),/BRIDGE_CREDENTIAL_CONFIG/);
});
