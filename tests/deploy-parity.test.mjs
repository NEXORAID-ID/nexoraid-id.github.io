import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {bashSyntax,bashFile,runBash} from './platform-bash.mjs';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('all authorized deployment routes pin Wrangler and gate migrations before remote mutation',async()=>{
 for(const p of ['v4/scripts/setup.sh','v4/scripts/redeploy.sh','.github/workflows/cloudflare-v4.yml']){
  const s=await read(p);
  assert.ok(!/wrangler@4(?:\s|["']|$)/m.test(s),p);
  const gate=s.indexOf('node v4/scripts/financial-migration-gate.mjs');
  const migrate=s.search(/d1 migrations apply (?:nexoraid-v4|"\$D1_DATABASE_NAME") --remote/);
  assert.ok(gate>=0&&migrate>gate,p);
  assert.ok(s.indexOf('deploy --dry-run')>=0&&s.indexOf('deploy --dry-run')<migrate,p);
  assert.ok(s.indexOf('node tests/browser.mjs')>=0&&s.indexOf('node tests/browser.mjs')<migrate,p);
  if(p.endsWith('.sh'))assert.equal(bashSyntax(new URL('../'+p,import.meta.url)).status,0,p);
 }
});
test('manual redeploy copies every portal PWA asset',async()=>{
 const s=await read('v4/scripts/redeploy.sh');
 for(const p of ['portal.html','portal.css','portal.mjs','portal-ui.mjs','portal-core.mjs','portal-customer-sync.mjs','portal-history.mjs','portal-business.mjs','portal-products.mjs','portal-owner.mjs','portal-catalog-images.mjs','portal-seller-review.mjs','portal-seller-payout.mjs','portal-xlsx.mjs','portal-inventory.mjs','portal.webmanifest','portal-sw.js','portal-offline.html'])assert.ok(s.includes(p),p);
});

test('GitHub Pages push and pull request events cannot deploy production',async()=>{
 const s=(await read('.github/workflows/pages.yml')).replace(/\r\n/g,'\n');
 assert.match(s,/workflow_dispatch:\n\s+inputs:\n\s+deploy_pages:[\s\S]*?type: boolean[\s\S]*?default: false/);
 assert.match(s,/if: github\.event_name == 'workflow_dispatch' && inputs\.deploy_pages == true && github\.ref == 'refs\/heads\/main'/);
 const deploy=s.slice(s.indexOf('\n  deploy:'));
 assert.match(deploy,/if: github\.event_name == 'workflow_dispatch' && inputs\.deploy_pages == true && github\.ref == 'refs\/heads\/main'/);
});

test('manual redeploy and prepare copy the identical portal asset list',async()=>{
 const prepare=await read('v4/scripts/prepare.mjs'),manual=await read('v4/scripts/redeploy.sh');
 const a=prepare.match(/for\(const name of \[(.*?)\]\)/)?.[1]?.match(/'[^']+'/g)?.map(x=>x.slice(1,-1));
 const b=manual.match(/for file in (.*?)\s*; do cp/ )?.[1]?.split(/\s+/);
 assert.ok(a?.length&&b?.length);assert.deepEqual([...a].sort(),[...b].sort());
});

test('production workflow exposes a read-only Fresh Start diagnostic before the financial migration gate',async()=>{
 const s=await read('.github/workflows/cloudflare-v4.yml');
 const inventory=s.indexOf('run: node v4/scripts/fresh-start-inventory.mjs');
 const gate=s.indexOf('name: Guard financial migrations with verified backup evidence');
 const mutate=s.search(/d1 migrations apply (?:nexoraid-v4|"\$D1_DATABASE_NAME") --remote/);
 assert.ok(inventory>=0&&inventory<gate&&gate<mutate);
 assert.ok(s.indexOf('run: node v4/scripts/fresh-start-inventory.mjs',inventory+1)>mutate);
});

test('financial gate checks live binding before any migration, and deployment verifies actual binding',async()=>{const a=await read('v4/scripts/financial-migration-gate.mjs'),b=await read('v4/scripts/verify.mjs');const binding=a.indexOf("execFileSync('python3',['v4/scripts/fresh-start-cutover-gate.py']"),inventory=a.indexOf("await readProductionD1(config,'SELECT name FROM d1_migrations ORDER BY name')");const probe=a.indexOf('await probeProductionD1(config)');assert.ok(binding>=0&&probe>binding&&inventory>probe);assert.match(b,/fresh-start-cutover-gate\.py','--verify-live'/);});

test('Codespaces Fresh Start is syntactically valid and has separate target and cutover approvals',async()=>{const p='v4/scripts/codespaces-fresh-start.sh',s=await read(p);assert.equal(bashSyntax(new URL('../'+p,import.meta.url)).status,0);assert.ok(s.indexOf('== PREPARE-TARGET')<s.indexOf('--prepare-target'));assert.ok(s.indexOf('== CUTOVER')<s.indexOf('gh secret set NEXORAID_FRESH_START_EVIDENCE'));assert.ok(!/d1 delete|DROP TABLE|DELETE FROM/.test(s));});

test('all audited Wrangler entry points use the same patched runtime wrapper',async()=>{
 const paths=["v4/scripts/backup.sh","v4/scripts/redeploy.sh","v4/scripts/read-migration-inventory.mjs","v4/scripts/fresh-start-check.mjs","v4/scripts/setup.sh","v4/scripts/codespaces-release.sh","v4/scripts/codespaces-fresh-start.sh","v4/scripts/finance-backup.py",".github/workflows/d1-local-gate.yml",".github/workflows/cloudflare-v4.yml",".github/workflows/cloudflare-staging.yml"];
 for(const p of paths){const s=await read(p);assert.ok(s.includes('v4/scripts/wrangler-safe.sh'),p);assert.doesNotMatch(s,/wrangler@4\.168\.0/,p);}
 for(const p of ['v4/scripts/fresh-start-inventory.mjs','v4/scripts/financial-migration-gate.mjs']){const s=await read(p);assert.match(s,/await readProductionD1\(/,p);assert.doesNotMatch(s,/d1','execute'/,p);}
 const direct=await read('v4/scripts/deployment-verification.mjs');assert.match(direct,/await readProductionD1\(config,'SELECT name FROM d1_migrations ORDER BY name'\)/);assert.match(direct,/https:\/\/api\.cloudflare\.com\/client\/v4\/accounts\//);assert.doesNotMatch(direct,/execFileSync|wrangler@/);
 const gate=await read('v4/scripts/release-security.sh'),wrapper=await read('v4/scripts/wrangler-safe.sh');
 assert.match(gate,/wrangler-safe\.sh.*--audit-only/);
 assert.match(wrapper,/"ws":"8\.23\.0"/);
 assert.ok(wrapper.indexOf(' audit ')<wrapper.indexOf(' ci '));
 assert.equal(bashSyntax(new URL('../v4/scripts/wrangler-safe.sh',import.meta.url)).status,0);
});

test('production deployment entry points cannot default missing maintenance to public launch',async()=>{
 const prepare=await read('v4/scripts/prepare.mjs'),verify=await read('v4/scripts/verify.mjs'),gate=await read('v4/scripts/financial-migration-gate.mjs'),redeploy=await read('v4/scripts/redeploy.sh'),setup=await read('v4/scripts/setup.sh'),workflow=await read('.github/workflows/cloudflare-v4.yml');
 assert.match(prepare,/origin===PRODUCTION_ORIGIN\?requireExplicitMaintenance\(process\.env\.MAINTENANCE_MODE\)/);
 assert.ok(prepare.indexOf('requireExplicitMaintenance(process.env.MAINTENANCE_MODE)')<prepare.indexOf("await mkdir('v4/.generated'"));
 assert.match(verify,/requireExplicitMaintenance\(config\.vars\?\.MAINTENANCE_MODE\)/);
 assert.ok(gate.indexOf('requireExplicitMaintenance(config.vars?.MAINTENANCE_MODE)')<gate.indexOf("execFileSync('python3'"));
 assert.ok(redeploy.indexOf('requireExplicitMaintenance(c.vars?.MAINTENANCE_MODE)')<redeploy.indexOf('fs.writeFileSync'));
 assert.match(setup,/export MAINTENANCE_MODE=true\nnode v4\/scripts\/prepare\.mjs/);
 assert.match(workflow,/for name in MAINTENANCE_MODE WEB_RANDOM_ASSIGNMENT_EXCLUSIVE/);
});

test('routine manual redeploy and backup follow exact live Fresh Start binding, never implicit old D1',async()=>{
 const redeploy=await read('v4/scripts/redeploy.sh'),backup=await read('v4/scripts/backup.sh');
 assert.ok(redeploy.indexOf('git fetch origin main')<redeploy.indexOf('npm test'));
 assert.match(redeploy,/git rev-parse origin\/main/);
 assert.ok(redeploy.indexOf('fresh-start-cutover-gate.py --verify-live')<redeploy.indexOf('v4/scripts/backup.sh'));
 assert.ok(redeploy.includes('d1 migrations apply "$D1_DATABASE_NAME" --remote'));
 assert.doesNotMatch(redeploy,/d1 migrations apply nexoraid-v4 --remote/);
 assert.ok(backup.includes('d1 export "$D1_DATABASE_NAME" --remote'));
 assert.doesNotMatch(backup,/d1 export nexoraid-v4 --remote/);
 const exportAt=backup.indexOf('d1 export '),before=backup.indexOf('fresh-start-cutover-gate.py --verify-live'),after=backup.indexOf('fresh-start-cutover-gate.py --verify-live',before+1);
 assert.ok(before>=0&&before<exportAt&&after>exportAt&&after<backup.indexOf('age -r'));
 assert.equal(bashSyntax(new URL('../v4/scripts/backup.sh',import.meta.url)).status,0);
});

test('all production deployment paths refuse public launch with disabled required checkout policies',async()=>{
 const prepare=await read('v4/scripts/prepare.mjs'),gate=await read('v4/scripts/financial-migration-gate.mjs'),verify=await read('v4/scripts/verify.mjs');
 assert.ok(prepare.indexOf('requirePublicLaunchPolicies(process.env)')<prepare.indexOf("await mkdir('v4/.generated'"));
 assert.ok(gate.indexOf('requirePublicLaunchPolicies(config.vars)')<gate.indexOf("execFileSync('python3'"));
 assert.ok(verify.indexOf('requirePublicLaunchPolicies(config.vars)')<verify.indexOf("execFileSync('python3'"));
});

// A storefront-only edit must deploy the Worker, not only GitHub Pages.
test('Cloudflare push paths include all root storefront assets',async()=>{
 const s=await read('.github/workflows/cloudflare-v4.yml');
 for(const glob of ["'*.html'","'*.css'","'*.js'","'*.mjs'","'assets/**'","'v4/**'","'scripts/**'","'tests/**'"])assert.ok(s.includes('- '+glob),glob);
});

test('protected automatic backup and manual evidence paths both gate migration',async()=>{
 const workflow=await read('.github/workflows/cloudflare-v4.yml'),helper=await read('v4/scripts/ci-finance-backup-gate.sh');
 const start=workflow.indexOf('name: Guard financial migrations with verified backup evidence'),end=workflow.indexOf('name: Apply D1 migrations and deploy');
 assert.ok(start>=0&&end>start);
 const block=workflow.slice(start,end);
 assert.match(block,/if \[\[ "\$NEXORAID_AUTO_BACKUP_APPROVED" == true \]\]; then\s+bash v4\/scripts\/ci-finance-backup-gate\.sh\s+else\s+node v4\/scripts\/financial-migration-gate\.mjs\s+fi/);
 assert.ok(workflow.indexOf('environment: cloudflare-v4')<start);
 assert.match(helper,/NEXORAID_WRITERS_FROZEN:-.*== true/);
 assert.ok(helper.indexOf('unset NEXORAID_FINANCE_BACKUP_EVIDENCE')<helper.indexOf('python3 v4/scripts/finance-backup.py --ci-ephemeral'));
 assert.ok(helper.indexOf('python3 v4/scripts/finance-backup.py --ci-ephemeral')<helper.indexOf('node v4/scripts/financial-migration-gate.mjs'));
 assert.doesNotMatch(helper,/d1 migrations apply|gh secret set|--identity /);
 assert.equal(bashSyntax(new URL('../v4/scripts/ci-finance-backup-gate.sh',import.meta.url)).status,0);
});

test('protected deployment refuses stale or unverifiable main before backup and migration',async()=>{
 const workflow=await read('.github/workflows/cloudflare-v4.yml'),script=bashFile(new URL('../v4/scripts/require-current-release.sh',import.meta.url));
 const checks=[...workflow.matchAll(/bash v4\/scripts\/require-current-release\.sh/g)].map(m=>m.index);
 assert.equal(checks.length,3);assert.ok(checks[0]<workflow.indexOf('name: Validate and build'));assert.ok(checks[1]<workflow.indexOf('name: Guard financial migrations'));assert.ok(checks[2]<workflow.indexOf('d1 migrations apply "$D1_DATABASE_NAME" --remote'));
 const sha='a'.repeat(40),env={...process.env,GITHUB_REPOSITORY:'NEXORAID-ID/nexoraid-id.github.io',GITHUB_REPOSITORY_ID:'1385964125',GITHUB_REF:'refs/heads/main',GITHUB_SHA:sha,FIXTURE_CHECKOUT:sha,FIXTURE_MAIN:sha,FIXTURE_API_FAIL:'no'};
 const fixture='git(){ printf "%s\\n" "$FIXTURE_CHECKOUT"; }; gh(){ [ "$FIXTURE_API_FAIL" != yes ] || return 1; printf "%s\\n" "$FIXTURE_MAIN"; }; source "$1"';
 const run=patch=>runBash(['-c',fixture,'fixture',script],{env:{...env,...patch}});
 const baseline=run({});assert.equal(baseline.status,0,baseline.stderr||baseline.stdout);
 assert.equal(run({GITHUB_REPOSITORY:'jxxzy/nexoraid-id.github.io'}).status,0);
 for(const patch of [{GITHUB_REPOSITORY_ID:'123'},{GITHUB_REPOSITORY_ID:''},{GITHUB_REPOSITORY:'other/nexoraid-id.github.io'},{FIXTURE_MAIN:'b'.repeat(40)},{FIXTURE_API_FAIL:'yes'},{FIXTURE_CHECKOUT:'b'.repeat(40)},{GITHUB_REF:'refs/heads/other'},{GITHUB_SHA:''}])assert.equal(run(patch).status,1);
});

test('pending schema 37 push validates candidate without requesting protected production approval',async()=>{
 const {releaseIntent}=await import('../v4/scripts/release-intent.mjs'),health={status:'ok',database_ready:true,schema:36,maintenance:true},p={has37:true,event:'push',health};
 assert.equal(releaseIntent(p),'hold');assert.equal(releaseIntent({...p,health:{...health,schema:37}}),'deploy');
 assert.equal(releaseIntent({has37:false}),'deploy');
 assert.throws(()=>releaseIntent({...p,health:null}));
 assert.throws(()=>releaseIntent({...p,health:{...health,database_ready:false}}));
 const dispatch={...p,event:'workflow_dispatch',automaticBackup:'true',writersFrozen:'true'};
 assert.equal(releaseIntent(dispatch),'deploy');
 for(const patch of [{automaticBackup:'false'},{writersFrozen:'false'},{health:{...health,maintenance:false}}])assert.throws(()=>releaseIntent({...dispatch,...patch}));
 const workflow=await read('.github/workflows/cloudflare-v4.yml');
 assert.match(workflow,/needs: \[security, staging, release-intent\]/);assert.match(workflow,/needs\.release-intent\.outputs\.intent == 'deploy'/);
 const manual=await read('v4/scripts/codespaces-release.sh');
 assert.ok(manual.indexOf('Pending schema 37:')<manual.indexOf('age-keygen -o'));
 assert.equal(bashSyntax(new URL('../v4/scripts/codespaces-release.sh',import.meta.url)).status,0);
});

 test('rental reconciliation accepts schema 37 only after exact inventory verification',async()=>{const s=await read('.github/workflows/cloudflare-v4.yml');assert.match(s,/\[35,36,37\]\.includes\(await verifyProductionMigrations\(\)\)/);assert.ok(s.indexOf('name: Verify deployment')<s.indexOf('name: Reconcile Owner-approved'));});

test('owner Codespaces resolves transferred repository by immutable ID and refuses unrelated repositories',async()=>{for(const p of ['codespaces-release.sh','codespaces-fresh-start.sh','codespaces-archive-plan.sh','codespaces-fresh-preflight.sh']){const s=await read('v4/scripts/'+p);assert.match(s,/gh api repositories\/1385964125 --jq \.full_name/,p);assert.match(s,/Unexpected release repository/,p);assert.doesNotMatch(s,/^REPO=NEXORAID-ID\//m,p);assert.equal(bashSyntax(new URL('../v4/scripts/'+p,import.meta.url)).status,0,p);}});
