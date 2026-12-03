import {execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {migrationInventory} from './financial-migration-gate.mjs';
let dir;
try{
 const id=process.env.D1_DATABASE_ID,name=process.env.D1_DATABASE_NAME||'nexoraid-v4';
 if(!/^nexoraid-v4(?:-fresh-\d{8}(?:-[a-z0-9]{1,12})?)?$/.test(name))throw Error('Unknown target');
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id||'')||!process.env.CLOUDFLARE_API_TOKEN||!process.env.CLOUDFLARE_ACCOUNT_ID)throw Error('Missing target');
 dir=await mkdtemp(join(tmpdir(),'nexoraid-migration-inventory-'));
 const config=join(dir,'wrangler.json');
 await writeFile(config,JSON.stringify({name:'nexoraid-v4',compatibility_date:'2026-10-01',d1_databases:[{binding:'DB',database_name:name,database_id:id}]}),{mode:0o600});
 const result=JSON.parse(execFileSync('bash',['v4/scripts/wrangler-safe.sh','d1','execute',name,'--remote','--config',config,'--json','--command','SELECT name FROM d1_migrations ORDER BY name'],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:120000,maxBuffer:1024*1024}));
 if(!Array.isArray(result)||result.length!==1||result[0].success!==true||!Array.isArray(result[0].results))throw Error('Invalid inventory response');
 const local=(await readdir(new URL('../migrations/',import.meta.url))).filter(x=>x.endsWith('.sql'));
 console.log(JSON.stringify(migrationInventory(local,result[0].results.map(x=>x.name)),null,2));
 // Read-only aggregate; a date boundary alone does NOT establish synthetic provenance.
 // WIB December starts at 2026-11-30T17:00:00Z. Do not print order/customer IDs.
 const cutoff=Math.floor(Date.parse('2026-12-01T00:00:00+07:00')/1000);
 const sql=`SELECT COUNT(*) AS all_orders,
 COALESCE(SUM(CASE WHEN o.created_at<${cutoff} THEN 1 ELSE 0 END),0) AS before_december,
 COALESCE(SUM(CASE WHEN o.created_at>=${cutoff} THEN 1 ELSE 0 END),0) AS december_orders,
 COALESCE(SUM(CASE WHEN o.created_at<${cutoff} AND o.status NOT IN ('completed','cancelled') THEN 1 ELSE 0 END),0) AS old_active,
 COALESCE(SUM(CASE WHEN o.created_at<${cutoff} AND EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=o.id AND f.state='paid') THEN 1 ELSE 0 END),0) AS old_paid,
 COALESCE(SUM(CASE WHEN o.created_at<${cutoff} AND EXISTS(SELECT 1 FROM order_receipts r WHERE r.order_id=o.id) THEN 1 ELSE 0 END),0) AS old_receipts,
 COALESCE(SUM(CASE WHEN o.created_at<${cutoff} AND EXISTS(SELECT 1 FROM all_order_settlements s WHERE s.order_id=o.id) THEN 1 ELSE 0 END),0) AS old_settled,
 COALESCE(SUM(CASE WHEN o.created_at<${cutoff} AND EXISTS(SELECT 1 FROM order_ticket_links l WHERE l.order_id=o.id) THEN 1 ELSE 0 END),0) AS old_linked
 FROM orders o`;
 if(result[0].results.some(x=>x.name==='0024_account_suspension.sql')){
  const rows=JSON.parse(execFileSync('bash',['v4/scripts/wrangler-safe.sh','d1','execute',name,'--remote','--config',config,'--json','--command',sql],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:120000,maxBuffer:1024*1024}));
  if(rows.length!==1||rows[0].success!==true||rows[0].results?.length!==1||Object.values(rows[0].results[0]).some(n=>!Number.isSafeInteger(n)||n<0))throw Error('Invalid order aggregate');
  console.log('Fresh-start order aggregate: '+JSON.stringify({...rows[0].results[0],synthetic_provenance_verified:false,deleted:0}));
 }
}catch{console.error('Read-only inventory unavailable. Check authorized environment configuration. No mutation attempted.');process.exitCode=1;}
finally{if(dir)await rm(dir,{recursive:true,force:true});}
