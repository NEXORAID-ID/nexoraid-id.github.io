import {readdir,writeFile} from 'node:fs/promises';
import {verifyMigrationHistory,verifyReleaseHealth} from './deployment-verification.mjs';
import {inspectCatalog} from './catalog-readiness.mjs';
import {services} from '../../services-data.js';
import {inspectOAuthEntry, publicLaunchReady, diagnosticProbeReady} from './public-launch-readiness.mjs';
const expected=process.env.EXPECTED_PRODUCTION_SHA||process.env.GITHUB_SHA;
if(!/^[a-f0-9]{40}$/i.test(expected||''))throw Error('Expected Git SHA missing');
const report={checked_at:new Date().toISOString(),repository_sha:expected,production_sha:null,health:null,expected_schema:null,sha_match:false,match:false,public_ready:false,migration_inventory_verified:false};
try{
 const migrations=(await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql'));
 report.expected_schema=verifyMigrationHistory(migrations,migrations);
 const r=await fetch('https://nexoraid-v4.nexoraid.workers.dev/api/health',{redirect:'error',signal:AbortSignal.timeout(15000)});
 const h=await r.json();
 report.http_status=r.status;
 report.production_sha=/^[a-f0-9]{40}$/i.test(h?.release||'')?h.release:null;
 report.sha_match=report.production_sha===expected;
 report.health={database_configured:h?.database_configured===true,database_ready:h?.database_ready===true,login_configured:h?.login_configured===true,schema:Number.isInteger(h?.schema)?h.schema:null,maintenance:typeof h?.maintenance==='boolean'?h.maintenance:null,random_assignment_exclusive:h?.random_assignment_exclusive===true,auto_fixed_invoice:h?.auto_fixed_invoice===true,direct_checkout:h?.direct_checkout===true,shared_cart:h?.shared_cart===true,seller_finance_enabled:h?.seller_finance_enabled===true};
 if(r.ok){
   const state=verifyReleaseHealth(h,expected);
   report.match=true;
   report.public_ready=state.public_ready;
 }
}catch{report.error='Production release health unavailable or invalid';}
try{
 const r=await fetch('https://nexoraid-v4.nexoraid.workers.dev/api/catalog',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 report.catalog_http_status=r.status;
 report.catalog=inspectCatalog(r.ok?await r.json():null,services);
}catch{report.catalog={contract_ok:false,errors:['catalog_request_failed']};}
// Probe public OAuth entry without following the redirect or printing cookies/state.
try{
 const response=await fetch('https://nexoraid-v4.nexoraid.workers.dev/api/auth/login',{redirect:'manual',cache:'no-store',headers:{'Sec-Fetch-Mode':'navigate'},signal:AbortSignal.timeout(15000)});
 report.oauth_entry=inspectOAuthEntry(response.status,response.headers.get('location'));
}catch{report.oauth_entry={error:'PUBLIC_OAUTH_PROBE_FAILED'};}
const diagnosticOnly=process.env.PR_DIAGNOSTIC_ONLY==='true'&&process.env.GITHUB_EVENT_NAME==='pull_request';
report.mode=diagnosticOnly?'pr_observation_only':'strict_public_release';
// Public probes do not have D1 credentials and cannot certify the applied migration inventory.
report.migration_inventory_reason='INDEPENDENT_D1_VERIFICATION_REQUIRED';
report.public_launch_verified=publicLaunchReady(report)&&!diagnosticOnly;
report.diagnostic_probe_ok=diagnosticProbeReady(report);
console.log(JSON.stringify(report,null,2));
await writeFile('release-drift-evidence.json',JSON.stringify(report,null,2)+'\n');
if(!(diagnosticOnly?report.diagnostic_probe_ok:report.public_launch_verified))process.exitCode=1;
