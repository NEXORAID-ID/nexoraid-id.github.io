import {existsSync,appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
// Public health can hold a push, never authorize D1 writes. The protected
// exact inventory, migration evidence and live freeze checks still run later.
export function releaseIntent({has37,event,automaticBackup,writersFrozen,health}){
 if(!has37)return 'deploy';
 if(!health||health.status!=='ok'||health.database_ready!==true||!Number.isInteger(health.schema)||health.schema<36)throw Error('Cannot verify schema 36 or later for release intent');
 if(health.schema>=37)return 'deploy';
 if(event==='push')return 'hold';
 if(event!=='workflow_dispatch'||automaticBackup!=='true'||writersFrozen!=='true'||health.maintenance!==true)throw Error('Pending schema 37 requires explicit semi-automatic dispatch, confirmed writer freeze and live maintenance');
 return 'deploy';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const has37=existsSync(new URL('../migrations/0037_payment_recovery.sql',import.meta.url));
  let health;
  if(has37){
   const r=await fetch('https://nexoraid-v4.nexoraid.workers.dev/api/health',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw Error('Production health unavailable');
   health=await r.json();
  }
  const intent=releaseIntent({has37,event:process.env.GITHUB_EVENT_NAME,automaticBackup:process.env.NEXORAID_AUTO_BACKUP_APPROVED,writersFrozen:process.env.NEXORAID_WRITERS_FROZEN,health});
  appendFileSync(process.env.GITHUB_OUTPUT,'intent='+intent+'\n');
  const summary=intent==='hold'?'Schema 37 held: web candidate validation only; no protected deployment requested.':'Release intent permitted; protected migration and deployment gates still required.';
  console.log(summary);if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary+'\n');
 }catch(e){console.error('Release intent unavailable or not authorized; no deployment requested.');process.exitCode=1;}
}
