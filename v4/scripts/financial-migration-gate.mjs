import {validateProductionTarget,requireExplicitMaintenance,requirePublicLaunchPolicies,readProductionD1,D1ReadError,probeProductionD1} from './deployment-verification.mjs';
import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const filePattern=/^\d{4}_[a-z0-9_]+\.sql$/;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function migrationInventory(files,applied){
 if(!Array.isArray(files)||!Array.isArray(applied)||[...files,...applied].some(x=>typeof x!=='string'||!filePattern.test(x)))throw Error('Invalid migration inventory');
 return {local:[...files].sort(),applied:[...applied].sort(),pending:files.filter(x=>!applied.includes(x)).sort(),unknown:applied.filter(x=>!files.includes(x)).sort()};
}
export function pendingFinancialMigrations(files,applied){
 if(!Array.isArray(files)||!Array.isArray(applied)||[...files,...applied].some(x=>typeof x!=='string'||!filePattern.test(x)))throw Error('Invalid migration inventory');
 const ordered=[...files].sort();
 const versions=ordered.map(x=>Number(x.slice(0,4)));
 if(versions.some((v,i)=>v<1||(i>0&&v!==versions[i-1]+1)))throw Error('Migration sequence has a gap or duplicate version');
 const actual=[...applied].sort();
 if(actual.length>ordered.length||actual.some((name,i)=>name!==ordered[i]))throw Error('Migration inventory diverged: applied history must be an exact prefix');
 // Never attest new schema against an incomplete pre-0016 baseline.
 if(ordered.some(x=>Number(x.slice(0,4))>=16)&&ordered.some(x=>Number(x.slice(0,4))<16&&!actual.includes(x)))throw Error('Migration inventory diverged: baseline not applied');
 return ordered.slice(actual.length).filter(x=>Number(x.slice(0,4))>=16);
}
// Only fixed, non-secret diagnostics may be emitted by the CLI.
class EvidenceGateError extends Error {}
const evidenceFailure=message=>{throw new EvidenceGateError(message);};
// Owner requires completed web validation before the schema 37 semi-automatic release.
export function requireSemiAutomaticMigration(pending,env){
 if(!pending.includes('0037_payment_recovery.sql'))return;
 if(env.GITHUB_EVENT_NAME!=='workflow_dispatch'||env.NEXORAID_AUTO_BACKUP_APPROVED!=='true'||env.NEXORAID_WRITERS_FROZEN!=='true')
  evidenceFailure('Schema 37 requires explicit Owner-approved semi-automatic backup dispatch after web validation; push deployments cannot apply it.');
}
export function verifyEvidence(evidence,{databaseId,pending,digest,candidateSha,now=Date.now()}){
 if(!pending.length)return;
 if(!evidence||typeof evidence!=='object'||Array.isArray(evidence))evidenceFailure('Owner-approved encrypted backup and restore evidence required: missing or invalid JSON.');
 if(evidence.database_id!==databaseId)evidenceFailure('Backup evidence is for a different database binding.');
 if(evidence.migration_digest!==digest)evidenceFailure('Backup evidence migration digest does not match the exact pending SQL.');
 if(!Array.isArray(evidence.pending_migrations)||JSON.stringify(evidence.pending_migrations)!==JSON.stringify(pending))evidenceFailure('Backup evidence pending migration list does not match.');
 if(!sha(evidence.backup_sha256))evidenceFailure('Backup ciphertext checksum is missing or invalid.');
 if(evidence.external_encrypted_copy!==true)evidenceFailure('External encrypted backup is not attested.');
 if(evidence.isolated_restore_verified!==true)evidenceFailure('Isolated restore is not attested.');
 if(evidence.independent_totals_matched!==true)evidenceFailure('Independent financial totals reconciliation is not attested.');
 if(evidence.attachment_checksums_matched!==true)evidenceFailure('Attachment checksum reconciliation is not attested.');
 if(evidence.isolated_upgrade_rehearsed!==true)evidenceFailure('Isolated schema upgrade rehearsal is not attested.');
 if(!(/^[a-f0-9]{40}$/).test(evidence.rehearsal_candidate_sha||''))evidenceFailure('Rehearsal candidate commit is missing or invalid.');
 if(candidateSha!==undefined&&(!/^[a-f0-9]{40}$/.test(candidateSha)||evidence.rehearsal_candidate_sha!==candidateSha||evidence.schema_contract_verified!==true))evidenceFailure('Exact rehearsal commit and schema contract verification required.');
 const time=Date.parse(evidence.verified_at);
 if(!Number.isFinite(time)||time>now||now-time>24*60*60*1000)
  evidenceFailure('Backup restore evidence must be recent (24 hours)');
}
// Check both the existing live Worker and the intended deployment. An owner
// attestation alone is not evidence that the public write freeze is active.
export async function requireMigrationFreeze(config,fetcher=fetch){
 if(config?.vars?.MAINTENANCE_MODE!=='true')throw Error('Candidate must keep maintenance enabled during migration');
 const response=await fetcher(config.vars.PUBLIC_ORIGIN+'/api/health',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Live maintenance health unavailable');
 const health=await response.json();
 if(health?.status!=='ok'||health.database_ready!==true||health.maintenance!==true)
  throw Error('Live production maintenance must be active');
}
async function main(){
 const dir=new URL('../migrations/',import.meta.url);
 const files=(await readdir(dir)).filter(x=>x.endsWith('.sql')).sort();
 if(files.length===0||!files[0].startsWith('0001_')||files.some(x=>!filePattern.test(x)))throw Error('Invalid local migration inventory');
 if(!files.some(x=>Number(x.slice(0,4))>=16)){console.log('No new financial migration files; existing deploy gate unchanged.');return;}
 const config=JSON.parse(await readFile('v4/.generated/wrangler.json','utf8'));
 const databaseId=validateProductionTarget(config);
 requireExplicitMaintenance(config.vars?.MAINTENANCE_MODE);
 requirePublicLaunchPolicies(config.vars);
 // Independently verify the live binding, or require the dedicated approved Fresh Start gate.
 execFileSync('python3',['v4/scripts/fresh-start-cutover-gate.py'],{stdio:'inherit',timeout:300000});
 // Query the actual migration inventory using the existing authorized D1 configuration.
 // Never print remote response, credentials, database ID or raw errors.
 await probeProductionD1(config);console.log('D1 constant read-only baseline probe passed.');
 const response=await readProductionD1(config,'SELECT name FROM d1_migrations ORDER BY name');
 if(!Array.isArray(response)||response.length!==1||response[0].success!==true||!Array.isArray(response[0].results))throw Error('Migration inventory unavailable');
 const applied=response[0].results.map(x=>x.name);
 // Only validated migration filenames are printed, never the remote response or business data.
 console.log('Migration inventory (read-only): '+JSON.stringify(migrationInventory(files,applied)));
 const pending=pendingFinancialMigrations(files,applied);
 if(!pending.length){console.log('No pending financial migrations.');return;}
 requireSemiAutomaticMigration(pending,process.env);
 const hash=createHash('sha256');
 for(const name of pending){hash.update(name+'\0');hash.update(await readFile(new URL(name,dir)));hash.update('\0');}
 const digest=hash.digest('hex');
 console.log('Pending financial migrations: '+pending.join(', '));
 console.log('Migration digest: '+digest);
 let evidence=null;try{evidence=JSON.parse(process.env.NEXORAID_FINANCE_BACKUP_EVIDENCE||'null');}catch{}
 const candidateSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 verifyEvidence(evidence,{databaseId,pending,digest,candidateSha});
 await requireMigrationFreeze(config);
 console.log('Owner backup/restore attestation accepted for exact pending migrations. Independent restore remains owner responsibility.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{await main();}catch(error){console.error('Financial migration blocked: '+(error instanceof EvidenceGateError||error instanceof D1ReadError?error.message:'verify production migration inventory, target binding and active maintenance freeze.')+' See v4/RELEASE-GATE.md.');process.exitCode=1;}
}
