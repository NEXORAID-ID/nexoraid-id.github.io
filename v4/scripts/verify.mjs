import {verifyPortalResponse,verifyProductionMigrations,verifyReleaseHealth,requireProductionOrigin,verifyReleasePolicies,requireExplicitMaintenance,requirePublicLaunchPolicies,verifyBridgeCredentialIsolation} from './deployment-verification.mjs';
import {inspectCatalog} from './catalog-readiness.mjs';
import {inspectOAuthEntry,publicLaunchReady,diagnosticProbeReady} from './public-launch-readiness.mjs';
import {services} from '../../services-data.js';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const origin=requireProductionOrigin(process.env.PUBLIC_ORIGIN);
const config=JSON.parse(await readFile('v4/.generated/wrangler.json','utf8'));
const expectedMaintenance=requireExplicitMaintenance(config.vars?.MAINTENANCE_MODE);
requirePublicLaunchPolicies(config.vars);
const report={http_status:200,match:false,public_ready:false,expected_schema:null,migration_inventory_verified:false,health:null,catalog:null,oauth_entry:null};
async function check(path,validate,expected=200,headers={}){
 let last;
 for(let i=0;i<6;i++){
  try{
   const response=await fetch(origin+path,{redirect:'manual',cache:'no-store',headers,signal:AbortSignal.timeout(15000)});
   if(response.status!==expected)throw Error('HTTP '+response.status+'; content-type='+response.headers.get('content-type'));
   await validate(response);console.log(path+' OK ('+expected+')');return;
  }catch(e){last=e;if(i<5)await new Promise(r=>setTimeout(r,3000));}
 }
 throw Error(path+': '+last.message);
}
const expected=process.env.RELEASE_SHA||process.env.GITHUB_SHA;
execFileSync('python3',['v4/scripts/fresh-start-cutover-gate.py','--verify-live'],{stdio:'inherit',timeout:120000});
const appliedCount=await verifyProductionMigrations();
report.expected_schema=appliedCount;
report.migration_inventory_verified=true;
console.log('Exact production migration inventory verified: '+appliedCount+' migrations');
await check('/api/health',async r=>{
 const health=await r.json();
 const state=verifyReleaseHealth(health,expected);
 const policies=verifyReleasePolicies(health,config.vars);
 console.log('Release policies: '+JSON.stringify(policies));
 if(state.runtime_schema!==appliedCount)throw Error('Runtime schema differs from exact migration inventory');
 if(state.maintenance!==expectedMaintenance)throw Error('Live maintenance differs from deployment configuration');
 report.health=health;
 report.match=true;
 report.public_ready=state.public_ready;
 console.log('Release health (not full launch acceptance): '+JSON.stringify(state));
});
await check('/api/catalog',async r=>{const catalog=inspectCatalog(await r.json(),services);if(!catalog.contract_ok)throw Error('Live catalog contract failed: '+catalog.errors.join(','));report.catalog=catalog;});
for(const p of ['/','/login.html'])await check(p,async r=>{if(!r.headers.get('content-type')?.includes('text/html'))throw Error('Not HTML');});
await check('/portal.html',async r=>verifyPortalResponse(r,expectedMaintenance),expectedMaintenance?303:200);
if(expectedMaintenance){
 await check('/api/auth/login',async r=>{if(!(await r.json()).error)throw Error('Expected maintenance denial');report.oauth_entry=inspectOAuthEntry(r.status,r.headers.get('location'));},503,{'Sec-Fetch-Mode':'navigate'});
}else{
 await check('/api/auth/login',async r=>{const entry=inspectOAuthEntry(r.status,r.headers.get('location'));if(!entry.ok)throw Error('Public OAuth entry contract failed');report.oauth_entry=entry;},303,{'Sec-Fetch-Mode':'navigate'});
}
await check('/api/me',async r=>{if(!(await r.json()).error)throw Error('Expected auth rejection');},401);

for(const [path,key,method,body,extra] of [
 ['/api/bot/orders?probe=1',process.env.NEXORAID_BOT_API_KEY,'GET',undefined,{'x-discord-user-id':process.env.OWNER_DISCORD_ID}],
 ['/api/bot/ticket-queue',process.env.NEXORAID_TICKET_MACHINE_KEY,'POST',JSON.stringify({action:'health'}),{'content-type':'application/json'}]
]){
 if(!key)throw Error('Missing bridge verification credential');
 let passed=false,lastStatus='transport';
 for(let attempt=0;attempt<6;attempt++){
  try{
   const response=await fetch(origin+path,{method,body,headers:{authorization:'Bearer '+key,'x-discord-guild-id':'1487728359482851348',...extra},redirect:'error',signal:AbortSignal.timeout(15000)});
   lastStatus=String(response.status);const result=await response.json().catch(()=>null);
   if(response.ok&&result?.ok===true){passed=true;break;}
  }catch{}
  if(attempt<5)await new Promise(r=>setTimeout(r,3000));
 }
 if(!passed)throw Error(path+' authenticated read-only probe failed: HTTP '+lastStatus);
 console.log(path+' authenticated read-only probe OK');
}

const bridgeIsolation=await verifyBridgeCredentialIsolation({origin,actorKey:process.env.NEXORAID_BOT_API_KEY,machineKey:process.env.NEXORAID_TICKET_MACHINE_KEY,ownerId:process.env.OWNER_DISCORD_ID});
console.log('Current bridge credential isolation: '+JSON.stringify(bridgeIsolation));

 // Verify membership from the Worker runtime (not merely the GitHub runner).
 // A fixed result code is safe to log; never emit upstream responses or secrets.
 const membership=await fetch(origin+'/api/bot/health?membership=1',{headers:{authorization:'Bearer '+process.env.NEXORAID_BOT_API_KEY,'x-discord-user-id':process.env.OWNER_DISCORD_ID,'x-discord-guild-id':'1487728359482851348'},redirect:'error',signal:AbortSignal.timeout(20000)});
 const checkMembership=await membership.json().catch(()=>null);
 const knownReasons=['VERIFIED','NOT_MEMBER','GUILD_LOOKUP_FAILED','UNAUTHORIZED','FORBIDDEN','RATE_LIMITED','UPSTREAM_ERROR','IDENTITY_MISMATCH','INVALID_RESPONSE','NOT_CONFIGURED','TRANSPORT','UNEXPECTED_REDIRECT'];
 const safeReason=knownReasons.includes(checkMembership?.reason)?checkMembership.reason:'UNKNOWN';
 console.log('Worker membership diagnostic: '+JSON.stringify({ok:membership.ok&&checkMembership?.ok===true,reason:safeReason,upstream_status:Number.isInteger(checkMembership?.upstream_status)?checkMembership.upstream_status:0}));
 if(!membership.ok||checkMembership?.ok!==true)throw Error('Worker membership verification failed: '+safeReason);

// Only publish release readiness after the catalog, OAuth entry and both
// authenticated bridge checks have passed. This is not live transaction UAT.
const verified=expectedMaintenance?diagnosticProbeReady(report):publicLaunchReady(report);
if(!verified)throw Error('Final deployment readiness contract failed');
console.log('Final deployment verification: '+JSON.stringify({maintenance:expectedMaintenance,public_launch_verified:!expectedMaintenance,maintenance_diagnostic_verified:expectedMaintenance,actual_transaction_uat_verified:false,migration_inventory_verified:report.migration_inventory_verified,catalog_contract_verified:report.catalog.contract_ok,oauth_entry_verified:report.oauth_entry.ok}));
