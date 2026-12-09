import {readdir,readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';

const pattern=/^\d{4}_[a-z0-9_]+\.sql$/;
export function verifyMigrationHistory(local,applied){
 if(!Array.isArray(local)||!Array.isArray(applied)||!local.length||
    [...local,...applied].some(n=>typeof n!=='string'||!pattern.test(n)))
   throw Error('Invalid migration inventory');
 const expected=[...local].sort(),actual=[...applied].sort();
 if(expected.some((n,i)=>Number(n.slice(0,4))!==i+1))
   throw Error('Local migration sequence must start at 0001 and be contiguous');
 if(actual.length!==expected.length||actual.some((n,i)=>n!==expected[i]))
   throw Error('Production migration inventory does not exactly match candidate');
 return expected.length;
}
export function readAppliedHistory(response){
 if(!Array.isArray(response)||response.length!==1||response[0]?.success!==true||
    !Array.isArray(response[0].results))throw Error('Migration inventory unavailable');
 return response[0].results.map(row=>row?.name);
}
export function verifyReleaseHealth(h,expected){
 if(!/^[a-f0-9]{40}$/i.test(expected||''))
   throw Error('Exact expected release SHA required');
 if(h?.status!=='ok'||h.database_configured!==true||h.database_ready!==true||
    h.login_configured!==true||!Number.isInteger(h.schema)||h.schema<18||
    typeof h.maintenance!=='boolean'||h.release!==expected)
   throw Error('Release health or SHA mismatch');
 // Maintenance is allowed during a controlled deployment freeze, not public launch.
 return {runtime_schema:h.schema,maintenance:h.maintenance,public_ready:!h.maintenance};
}
export const PRODUCTION_ORIGIN='https://nexoraid-v4.nexoraid.workers.dev';
// Missing or malformed production policy must never imply a public launch.
export function requireExplicitMaintenance(value){
 if(value!=='true'&&value!=='false')throw Error('Explicit MAINTENANCE_MODE true or false required');
 return value==='true';
}
// Final public launch must not silently fall back to legacy checkout or
// manual assignment. A maintenance build may intentionally disable a flag.
export function requirePublicLaunchPolicies(vars){
 const maintenance=requireExplicitMaintenance(vars?.MAINTENANCE_MODE);
 const keys=['WEB_RANDOM_ASSIGNMENT_EXCLUSIVE','AUTO_FIXED_INVOICE_ENABLED','DIRECT_CHECKOUT_ENABLED','SHARED_CART_ENABLED'];
 if(Object.hasOwn(vars||{},'SELLER_FINANCE_ENABLED'))keys.push('SELLER_FINANCE_ENABLED');
 if(!maintenance&&keys.some(key=>vars?.[key]!=='true'))throw Error('Public launch requires all canonical checkout, invoice, cart and assignment policies enabled');
 return !maintenance;
}
export function requireProductionOrigin(origin){
 if(origin!==PRODUCTION_ORIGIN)throw Error('Unexpected production origin');
 return origin;
}
export function validateProductionTarget(config,expectedOrigin=PRODUCTION_ORIGIN){
 requireProductionOrigin(expectedOrigin);
 const targets=config?.d1_databases?.filter(d=>d.binding==='DB');
 if(config?.name!=='nexoraid-v4'||config.vars?.PUBLIC_ORIGIN!==expectedOrigin||
    targets?.length!==1||!/^nexoraid-v4(?:-fresh-\d{8}(?:-[a-z0-9]{1,12})?)?$/.test(targets[0].database_name||'')||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(targets[0].database_id||''))
   throw Error('Unexpected production target');
 return targets[0].database_id;
}

 // Direct provider read-only query: avoid repeated CLI installs and preserve safe failure diagnostics.
 // Only fixed SELECT statements from release scripts are supplied; never expose provider text or row data.
export class D1ReadError extends Error {}
// Classify provider messages locally; never print the actual SQL error, table, rows, or credentials.
export function classifyD1Failure(body){
 const message=typeof body?.errors?.[0]?.message==='string'?body.errors[0].message.slice(0,2048):'';
 if(/free tier daily row (?:read|write) limit|daily (?:rows? (?:read|written)|row (?:read|write)) limit/i.test(message))return 'DAILY_QUOTA_EXHAUSTED';
 if(/SQLITE_CORRUPT|database disk image is malformed/i.test(message))return 'STORAGE_CORRUPTION_REPORTED';
 if(/SQLITE_AUTH|not authorized|permission denied/i.test(message))return 'QUERY_AUTHORIZATION';
 if(/no such table|no such column|SQLITE_SCHEMA/i.test(message))return 'SCHEMA_MISMATCH';
 if(/SQLITE_FULL|database or disk is full/i.test(message))return 'STORAGE_FULL';
 if(/SQLITE_BUSY|SQLITE_LOCKED|database is locked|overloaded|reset because|restarting|internal error while starting up|temporarily unavailable/i.test(message))return 'TRANSIENT_STORAGE';
 if(/SQLITE_ERROR|syntax error/i.test(message))return 'SQL_ERROR';
 if(/internal error|internal server error/i.test(message))return 'PROVIDER_INTERNAL';
 return 'UNCLASSIFIED';
}
export async function readProductionD1(config,sql,{env=process.env,fetcher=fetch,sleep=delay}={}){
 const id=validateProductionTarget(config);
 const account=env.CLOUDFLARE_ACCOUNT_ID,token=env.CLOUDFLARE_API_TOKEN;
 if(!/^[a-f0-9]{32}$/i.test(account||'')||typeof token!=='string'||!token)throw new D1ReadError('D1_READ_CREDENTIAL_CONFIG');
 if(typeof sql!=='string'||!/^SELECT\s/i.test(sql)||/;|--|\/\*/.test(sql))throw new D1ReadError('D1_READ_QUERY_REJECTED');
 const endpoint='https://api.cloudflare.com/client/v4/accounts/'+account+'/d1/database/'+id+'/query';
 for(let attempt=0;attempt<3;attempt++){
  let response;
  try{response=await fetcher(endpoint,{method:'POST',redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({sql}),signal:AbortSignal.timeout(20000)});}
  catch{if(attempt<2){await sleep(1000*(attempt+1));continue;}throw new D1ReadError('D1_READ_TRANSPORT');}
  if(!response.ok){
   const status=Number.isInteger(response.status)&&response.status>=400&&response.status<=599?response.status:0;
   if((status===429||status>=500)&&attempt<2){await sleep(1000*(attempt+1));continue;}
   // Numeric provider codes only; never echo provider messages.
   let code='',kind='';try{const body=await response.json();const value=body?.errors?.[0]?.code;if(Number.isSafeInteger(value)&&value>0&&value<1000000){code='_CF_'+value;if(value===7500){kind=classifyD1Failure(body);}}}catch{}
   if(kind==='TRANSIENT_STORAGE'&&attempt<2){await sleep(1000*(attempt+1));continue;}
   throw new D1ReadError('D1_READ_HTTP_'+status+code+(kind?'_'+kind:''));
  }
  let body;try{body=await response.json();}catch{throw new D1ReadError('D1_READ_INVALID_JSON');}
  if(body?.success!==true||!Array.isArray(body.result)||body.result.length!==1||body.result[0]?.success!==true||!Array.isArray(body.result[0].results)){
   const value=body?.errors?.[0]?.code;
   throw new D1ReadError('D1_READ_INVALID_RESULT'+(Number.isSafeInteger(value)&&value>0&&value<1000000?'_CF_'+value:''));
  }
  return body.result;
 }
 throw new D1ReadError('D1_READ_RETRY_EXHAUSTED');
}

// A constant query isolates database availability from migration table or schema errors.
export async function probeProductionD1(config,options){
 try{
  const result=await readProductionD1(config,'SELECT 1 AS probe',options);
  if(result[0].results.length!==1||result[0].results[0]?.probe!==1)throw new D1ReadError('D1_PROBE_INVALID_RESULT');
 }catch(error){throw new D1ReadError('D1_BASELINE_PROBE_FAILED_'+(error instanceof D1ReadError?error.message:'UNKNOWN'));}
}
export async function verifyProductionMigrations(){
 const configPath='v4/.generated/wrangler.json';
 const config=JSON.parse(await readFile(configPath,'utf8'));
 validateProductionTarget(config);
 const local=(await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql'));
 await probeProductionD1(config);
 const response=await readProductionD1(config,'SELECT name FROM d1_migrations ORDER BY name');
 return verifyMigrationHistory(local,readAppliedHistory(response));
}

// Assert exact intended feature state, not merely a healthy Worker.
export function verifyReleasePolicies(health,vars){
 const expected={random_assignment_exclusive:vars?.WEB_RANDOM_ASSIGNMENT_EXCLUSIVE==='true',auto_fixed_invoice:vars?.AUTO_FIXED_INVOICE_ENABLED==='true',direct_checkout:vars?.DIRECT_CHECKOUT_ENABLED==='true'};
 if(Object.hasOwn(vars||{},'SHARED_CART_ENABLED'))expected.shared_cart=vars.SHARED_CART_ENABLED==='true';
 if(Object.hasOwn(vars||{},'SELLER_FINANCE_ENABLED'))expected.seller_finance_enabled=vars.SELLER_FINANCE_ENABLED==='true';
 for(const [key,value] of Object.entries(expected))if(health?.[key]!==value)throw Error('Live policy differs from deployment configuration: '+key);
 return expected;
}

// The anonymous portal is deliberately fenced during a write freeze.
export function verifyPortalResponse(response,maintenance){
 if(maintenance){
  if(response.status!==303||response.headers.get('location')!=='/login.html'||response.headers.get('cache-control')!=='no-store')throw Error('Expected non-cacheable maintenance portal redirect');
 }else if(response.status!==200||!response.headers.get('content-type')?.includes('text/html'))throw Error('Expected public portal HTML');
}

// Current credential isolation, not proof of past credential rotation.
// Every request is a health/probe operation; no order or account mutation.
export async function verifyBridgeCredentialIsolation({origin,actorKey,machineKey,ownerId,fetcher=fetch}){
 requireProductionOrigin(origin);
 if(!/^[a-f0-9]{64}$/i.test(actorKey||'')||!/^[a-f0-9]{64}$/i.test(machineKey||'')||actorKey===machineKey||!/^[0-9]{17,20}$/.test(ownerId||''))throw Error('BRIDGE_CREDENTIAL_CONFIG');
 const guild='1487728359482851348',wrongGuild='100000000000000000';
 const wrong=['0','1','2'].map(x=>x.repeat(64)).find(x=>x!==actorKey&&x!==machineKey);
 const cases=[
  ['actor_missing','actor',null,guild,ownerId,401],
  ['actor_invalid','actor',wrong,guild,ownerId,401],
  ['actor_reject_machine','actor',machineKey,guild,ownerId,401],
  ['actor_wrong_guild','actor',actorKey,wrongGuild,ownerId,403],
  ['machine_missing','machine',null,guild,null,401],
  ['machine_invalid','machine',wrong,guild,null,401],
  ['machine_reject_actor','machine',actorKey,guild,null,401],
  ['machine_wrong_guild','machine',machineKey,wrongGuild,null,403],
  ['machine_reject_impersonation','machine',machineKey,guild,ownerId,403]
 ];
 const results={};
 for(const [label,kind,key,guildId,actorId,expected] of cases){
  const headers={'x-discord-guild-id':guildId,...(key?{authorization:'Bearer '+key}:{}),...(actorId?{'x-discord-user-id':actorId}:{})};
  const machine=kind==='machine';
  if(machine)headers['content-type']='application/json';
  let response;
  try{response=await fetcher(origin+(machine?'/api/bot/ticket-queue':'/api/bot/orders?probe=1'),{method:machine?'POST':'GET',headers,body:machine?JSON.stringify({action:'health'}):undefined,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});}catch{throw Error('BRIDGE_NEGATIVE_TRANSPORT_'+label);}
  if(response.status!==expected)throw Error('BRIDGE_NEGATIVE_STATUS_'+label);
  results[label]=true;
 }
 return {ok:true,checks:cases.length,results,read_only:true,rotation_verified:false};
}
