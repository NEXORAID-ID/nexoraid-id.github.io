import {readdir,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';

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
export async function verifyProductionMigrations(){
 const configPath='v4/.generated/wrangler.json';
 const config=JSON.parse(await readFile(configPath,'utf8'));
 validateProductionTarget(config);
 const local=(await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql'));
 let response;
 try{
   response=JSON.parse(execFileSync('bash',['v4/scripts/wrangler-safe.sh','d1','execute',config.d1_databases[0].database_name,'--remote','--config',configPath,'--json','--command','SELECT name FROM d1_migrations ORDER BY name'],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:120000,maxBuffer:1024*1024}));
 }catch{throw Error('Production migration inventory query failed');}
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
