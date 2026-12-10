import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectOAuthEntry,publicLaunchReady,diagnosticProbeReady} from '../v4/scripts/public-launch-readiness.mjs';
const make=()=>{const u=new URL('https://discord.com/oauth2/authorize');for(const [k,v] of Object.entries({client_id:'123456789012345678',response_type:'code',scope:'identify guilds.members.read',code_challenge_method:'S256',code_challenge:'a'.repeat(43),redirect_uri:'https://nexoraid-v4.nexoraid.workers.dev/api/auth/callback',state:'fixture-private-state'}))u.searchParams.set(k,v);return u;};
test('public OAuth entry requires the exact trusted redirect, PKCE and both scopes',()=>{
 const u=make(),r=inspectOAuthEntry(303,u.href);assert.equal(r.ok,true);assert.ok(!JSON.stringify(r).includes('fixture-private-state'));
 for(const [key,value] of [['scope','identify'],['code_challenge','invalid'],['code_challenge_method','plain'],['redirect_uri','https://other.invalid/callback'],['state','']]){const v=make();v.searchParams.set(key,value);assert.equal(inspectOAuthEntry(303,v.href).ok,false);}
 assert.equal(inspectOAuthEntry(303,u.href.replace('discord.com','discord.com.invalid')).ok,false);
 assert.equal(inspectOAuthEntry(503,null).ok,false);
 assert.equal(inspectOAuthEntry(303,'invalid').ok,false);
});
test('public launch gate rejects maintenance, catalog drift, OAuth failure and release mismatch',()=>{
 const r={http_status:200,match:true,public_ready:true,migration_inventory_verified:true,expected_schema:28,health:{database_configured:true,database_ready:true,login_configured:true,maintenance:false,schema:28,random_assignment_exclusive:true,auto_fixed_invoice:true,direct_checkout:true,shared_cart:true},catalog:{contract_ok:true},oauth_entry:{ok:true}};assert.equal(publicLaunchReady(r),true);
 for(const x of [{match:false},{public_ready:false},{health:{maintenance:true}},{catalog:{contract_ok:false}},{oauth_entry:{ok:false}}])assert.equal(publicLaunchReady({...r,...x}),false);
 for(const expected_schema of [undefined,null,0,27,29])assert.equal(publicLaunchReady({...r,expected_schema}),false);
 for(const key of ['random_assignment_exclusive','auto_fixed_invoice','direct_checkout','shared_cart'])for(const value of [false,undefined,'true'])assert.equal(publicLaunchReady({...r,health:{...r.health,[key]:value}}),false);
 for(const schema of [18,27,29,'28',null])assert.equal(publicLaunchReady({...r,health:{...r.health,schema}}),false);
});

test('PR diagnostic can observe an intentional freeze without certifying public readiness',()=>{
 const r={http_status:200,match:false,public_ready:false,health:{database_configured:true,database_ready:true,login_configured:true,schema:28,maintenance:true},catalog:{contract_ok:true},oauth_entry:{status:503,ok:false}};
 assert.equal(diagnosticProbeReady(r),true);assert.equal(publicLaunchReady(r),false);
 assert.equal(diagnosticProbeReady({...r,oauth_entry:{status:500}}),false);
 assert.equal(diagnosticProbeReady({...r,health:{...r.health,database_ready:false}}),false);
 assert.equal(diagnosticProbeReady({...r,catalog:{contract_ok:false}}),false);
 assert.equal(diagnosticProbeReady({...r,health:{...r.health,maintenance:false}}),false);
});

test('schema 29 launch requires actual Seller finance readiness',()=>{const r={http_status:200,match:true,public_ready:true,migration_inventory_verified:true,expected_schema:29,health:{database_configured:true,database_ready:true,login_configured:true,maintenance:false,schema:29,random_assignment_exclusive:true,auto_fixed_invoice:true,direct_checkout:true,shared_cart:true},catalog:{contract_ok:true},oauth_entry:{ok:true}};assert.equal(publicLaunchReady(r),false);assert.equal(publicLaunchReady({...r,health:{...r.health,seller_finance_enabled:true}}),true);});

 
// Deterministic adversarial matrix: duplicate OAuth fields, conflicting values,
// and malformed single fields must never certify a public login entry.
test('anomaly audit: 560 ambiguous or malformed OAuth redirects fail closed',async t=>{
 const keys=['client_id','response_type','scope','state','redirect_uri','code_challenge','code_challenge_method'];
 const bad=['',' ','0','false','https://example.invalid','token','%00','identify','plain','a'.repeat(44)];
 let checked=0;
 for(const key of keys){
  for(const value of bad){
   for(const first of [true,false]){
    for(const status of [303,302,200,503]){
     await t.test(key+' duplicate '+checked,()=>{
      const u=make();
      if(first){const p=new URLSearchParams([[key,value],...u.searchParams]);u.search=p.toString();}else u.searchParams.append(key,value);
      const result=inspectOAuthEntry(status,u.href);
      assert.equal(result.ok,false);
      assert.equal(result.unambiguous,false);
      assert.ok(!JSON.stringify(result).includes('fixture-private-state'));
     });
     checked++;
    }
   }
  }
 }
 assert.equal(checked,560);
 t.diagnostic(JSON.stringify({adversarial_cases:checked,production_writes:0}));
});
test('OAuth verification requires a numeric client, authorization code, exact scopes and no fragment',()=>{
 for(const [key,value] of [['client_id','bad'],['response_type','token'],['scope','identify guilds.members.read email'],['scope','identify identify guilds.members.read'],['state',' ']]){
  const u=make();u.searchParams.set(key,value);assert.equal(inspectOAuthEntry(303,u.href).ok,false,key);
 }
 for(const key of ['client_id','response_type','state']){const u=make();u.searchParams.delete(key);assert.equal(inspectOAuthEntry(303,u.href).ok,false,key);}
 const u=make();u.hash='#unexpected';assert.equal(inspectOAuthEntry(303,u.href).ok,false);
});

const healthyReport=()=>({http_status:200,match:true,public_ready:true,migration_inventory_verified:true,expected_schema:34,health:{database_configured:true,database_ready:true,login_configured:true,maintenance:false,schema:34,random_assignment_exclusive:true,auto_fixed_invoice:true,direct_checkout:true,shared_cart:true,seller_finance_enabled:true},catalog:{contract_ok:true},oauth_entry:{ok:true}});
test('adversarial release dependencies: all 512 boolean combinations',async t=>{
 const keys=['database_configured','database_ready','login_configured','random_assignment_exclusive','auto_fixed_invoice','direct_checkout','shared_cart','seller_finance_enabled','oauth_entry'];
 for(let mask=0;mask<512;mask++)await t.test('release dependency mask '+mask.toString(2).padStart(9,'0'),()=>{const r=healthyReport();for(const [i,k] of keys.entries()){const v=Boolean(mask&(1<<i));if(k==='oauth_entry')r.oauth_entry.ok=v;else r.health[k]=v;}assert.equal(publicLaunchReady(r),mask===511);});
 t.diagnostic(JSON.stringify({release_combinations:512,production_writes:0}));
});
for(const key of ['database_configured','database_ready','login_configured'])for(const value of ['true',1,null,undefined])test('typed health rejects '+key+' '+String(value),()=>{const r=healthyReport();r.health[key]=value;assert.equal(publicLaunchReady(r),false);assert.equal(diagnosticProbeReady(r),false);});
for(const status of [201,204,301,400,401,503,undefined])test('public release rejects HTTP '+String(status),()=>assert.equal(publicLaunchReady({...healthyReport(),http_status:status}),false));

test('public launch requires independently verified exact migration inventory',()=>{for(const v of [false,undefined,null,'true'])assert.equal(publicLaunchReady({...healthyReport(),migration_inventory_verified:v}),false);});
