import test from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';import {readFile,readdir} from 'node:fs/promises';
import worker,{discordIdentity,boundedDiscordResponse} from '../v4/worker.mjs';
import {oauthGuildMember,discordWorkerRole,workerRoleSyncStatements,guildMembership} from '../v4/membership.mjs';
const id='444444444444444444',role='1511392414516903966',env={DISCORD_CLIENT_ID:'111111111111111111',DISCORD_CLIENT_SECRET:'test',PUBLIC_ORIGIN:'https://nexoraid.example'};
test('OAuth requests exact guild membership scope and trusted member endpoint',async()=>{
 const start=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/auth/login'),{...env,DB:{}});
 assert.equal(new URL(start.headers.get('location')).searchParams.get('scope'),'identify guilds.members.read');
 const calls=[];const r=await discordIdentity(env,'code',async(url,opts)=>{calls.push({url,opts});return Response.json(calls.length===1?{access_token:'test-token'}:calls.length===2?{id,username:'test'}:{roles:[role,'1553279763223814204']});},()=>{},'v',true);
 assert.equal(calls[2].url,'https://discord.com/api/v10/users/@me/guilds/1487728359482851348/member');assert.equal(calls[2].opts.headers.authorization,'Bearer test-token');assert.equal(discordWorkerRole(r.membership),true);
});
test('membership failure and wrong role fail closed without granting worker',async()=>{
 assert.equal(discordWorkerRole(await oauthGuildMember(id,'x',async()=>Response.json({roles:['1503411734885568653']}))),false);
 assert.equal((await oauthGuildMember(id,'x',async()=>Response.json({}))).status,503);
 assert.equal((await oauthGuildMember(id,'x',async()=>Response.json({roles:[123]}))).status,503);
 assert.equal(discordWorkerRole(await oauthGuildMember(id,'x',async()=>Response.json({user:{id:'555555555555555555'},roles:[role]}))),false);
 assert.equal((await oauthGuildMember(id,'x',async()=>Response.json({code:10007},{status:404}))).status,403);
 assert.equal((await guildMembership({DISCORD_MEMBERSHIP_BOT_TOKEN:'x'},id,async()=>Response.json({},{status:401}))).reason,'UNAUTHORIZED');
});
test('D1 sync grants only verified worker, revokes stale sessions, preserves owner-approved seller and management',async()=>{
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const n of ['0001_initial.sql','0002_management.sql'])db.exec(await readFile(new URL('../v4/migrations/'+n,import.meta.url),'utf8'));
 const adapter={prepare(sql){return {bind(...args){return {run:()=>db.prepare(sql).run(...args)}}}}};
 const insert=db.prepare('INSERT INTO users VALUES(?,?,?,?)');
 insert.run(id,'worker','customer',1);insert.run('s','seller','seller',1);insert.run('m','management','customer',1);
 db.exec("INSERT INTO management_grants VALUES('m',1);INSERT INTO sessions VALUES('old','444444444444444444',999999)");
 const sync=(who,verified)=>{for(const q of workerRoleSyncStatements(adapter,who,verified,100))q.run();};
 sync(id,true);assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(id).role,'worker');assert.equal(db.prepare('SELECT COUNT(*) n FROM sessions').get().n,0);
 sync('s',true);sync('m',true);assert.equal(db.prepare("SELECT role FROM users WHERE id='s'").get().role,'seller');assert.equal(db.prepare("SELECT role FROM users WHERE id='m'").get().role,'worker');assert.equal(db.prepare("SELECT COUNT(*) n FROM management_grants WHERE user_id='m'").get().n,1);
 sync(id,false);assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(id).role,'customer');
 assert.equal(db.prepare('SELECT COUNT(*) n FROM audit_events').get().n,3);db.close();
});

test('actual OAuth callback creates verified worker session and /api/me resolves role without manual grant',async()=>{
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const n of (await readdir(new URL('../v4/migrations/',import.meta.url))).filter(x=>x.endsWith('.sql')).sort())db.exec(await readFile(new URL('../v4/migrations/'+n,import.meta.url),'utf8'));
 const DB={prepare(sql){return {bind(...args){return {async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}};},async first(){return db.prepare(sql).get(...args)||null;}};}};},async batch(stmts){db.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}};
 const state='a'.repeat(72),verifier='b'.repeat(43);
 const config={...env,DB,OWNER_DISCORD_ID:'999999999999999999'};
 const callback=()=>worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/auth/callback?code=fixture&state='+state,{headers:{cookie:'nexo_state='+state+'; nexo_pkce='+verifier}}),config);
 let calls=0;config.DISCORD_OAUTH_FETCH=async()=>++calls===1?Response.json({access_token:'fixture'}):calls===2?Response.json({id,username:'fixture'}):Response.json({roles:[role]});
 try{
 const r=await callback();assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/');
 const session=r.headers.getSetCookie().find(x=>x.startsWith('nexo_session='));assert.ok(session);assert.match(session,/Max-Age=900/);
 const me=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/me',{headers:{cookie:session.split(';')[0]}}),config);
 assert.equal(me.status,200);assert.equal((await me.json()).user.role,'customer'); // OAuth alone is not a fresh bot membership check.
 calls=0;config.DISCORD_OAUTH_FETCH=async()=>++calls===1?Response.json({access_token:'fixture'}):calls===2?Response.json({id,username:'fixture'}):Response.json({},{status:429});
 const failed=await callback();assert.match(failed.headers.get('location'),/membership_unavailable/);
 assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(id).role,'worker');
 assert.equal(db.prepare('SELECT COUNT(*) n FROM sessions').get().n,1);
 // Verified bot lookup enables persistent worker sessions on multiple devices.
 config.DISCORD_MEMBERSHIP_BOT_TOKEN='fixture';
 config.DISCORD_MEMBERSHIP_FETCH=async()=>Response.json({user:{id},roles:[role]});
 const startPersistent=async()=>{calls=0;config.DISCORD_OAUTH_FETCH=async()=>++calls===1?Response.json({access_token:'fixture'}):calls===2?Response.json({id,username:'fixture'}):Response.json({roles:[role]});const response=await callback();assert.equal(response.headers.get('location'),'/');const c=response.headers.getSetCookie().find(x=>x.startsWith('nexo_session='));assert.match(c,/^nexo_session=p1\./);assert.match(c,/Max-Age=604800/);return c.split(';')[0];};
 const persistentA=await startPersistent(),persistentB=await startPersistent();
 assert.notEqual(persistentA,persistentB);
 const who=async cookie=>{const response=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/me',{headers:{cookie}}),config);assert.equal(response.status,200);return (await response.json()).user.role;};
 assert.equal(await who(persistentA),'worker');assert.equal(await who(persistentB),'worker');
 for(const response of [()=>Response.json({},{status:429}),()=>Response.json({code:10007},{status:404}),()=>Response.json({user:{id},roles:[]})]){config.DISCORD_MEMBERSHIP_FETCH=async()=>response();assert.equal(await who(persistentA),'customer');}
 config.DISCORD_MEMBERSHIP_FETCH=async()=>Response.json({user:{id},roles:[role]});
 assert.equal(await who(persistentA),'worker');
 const logout=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/auth/logout',{method:'POST',headers:{origin:env.PUBLIC_ORIGIN,cookie:persistentA}}),config);
 assert.equal(logout.status,200);
 assert.equal((await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/me',{headers:{cookie:persistentA}}),config)).status,401);
 assert.equal(await who(persistentB),'worker');
 // New account can log in despite an unavailable guild lookup, with no staff grant.
 const newcomer='666666666666666666';
 for(const status of [404,403,429]){
  calls=0;config.DISCORD_OAUTH_FETCH=async()=>++calls===1?Response.json({access_token:'fixture'}):calls===2?Response.json({id:newcomer,username:'new'}):Response.json(status===404?{code:10007}:{},{status});
  const entry=await callback();assert.equal(entry.headers.get('location'),'/');
  const cookie=entry.headers.getSetCookie().find(x=>x.startsWith('nexo_session=')).split(';')[0];
  const me=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/me',{headers:{cookie}}),config);assert.equal((await me.json()).user.role,'customer');
  config.DISCORD_MEMBERSHIP_BOT_TOKEN='fixture';config.DISCORD_MEMBERSHIP_FETCH=async()=>Response.json({code:10007},{status:404});
  const membership=()=>worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/me/discord-membership',{headers:{cookie}}),config);
  assert.deepEqual(await (await membership()).json(),{membership:'not_joined'});
  config.DISCORD_MEMBERSHIP_FETCH=async()=>Response.json({user:{id:newcomer},roles:[]});assert.deepEqual(await (await membership()).json(),{membership:'joined'});
  const out=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/auth/logout',{method:'POST',headers:{origin:env.PUBLIC_ORIGIN,cookie}}),config);
  assert.equal(out.status,200);
  assert.equal((await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/me',{headers:{cookie}}),config)).status,401);
  calls=0;
  const relog=await callback();
  assert.equal(relog.status,303);
  const replacement=relog.headers.getSetCookie().find(x=>x.startsWith('nexo_session=')).split(';')[0];
  assert.notEqual(replacement,cookie);
  const after=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/me',{headers:{cookie:replacement}}),config);
  assert.equal(after.status,200);
  assert.equal((await after.json()).user.role,'customer');
 }
 }finally{db.close();}
});
test('runtime membership diagnostic requires exact owner and actor key; no arbitrary lookup or data exposure',async()=>{
 const owner='999999999999999999',key='a'.repeat(64);let calls=0;
 const config={...env,DB:{},OWNER_DISCORD_ID:owner,NEXORAID_BOT_API_KEY:key,DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture',DISCORD_MEMBERSHIP_FETCH:async url=>{calls++;assert.equal(url,'https://discord.com/api/v10/guilds/1487728359482851348/members/'+owner);return Response.json({user:{id:owner},roles:[role]});}};
 const call=(actor,token=key)=>worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/bot/health?membership=1&user_id='+id,{headers:{authorization:'Bearer '+token,'x-discord-user-id':actor,'x-discord-guild-id':'1487728359482851348'}}),config);
 assert.equal((await call(id)).status,403);assert.equal((await call(owner,'wrong')).status,401);assert.equal(calls,0);
 const r=await call(owner);assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,reason:'VERIFIED',upstream_status:200});assert.equal(calls,1);
 config.DISCORD_MEMBERSHIP_FETCH=async()=>Response.json({private:'never expose'},{status:401});
 const fail=await call(owner);assert.equal(fail.status,503);assert.deepEqual(await fail.json(),{ok:false,reason:'UNAUTHORIZED',upstream_status:401});
});

test('session authorization rechecks revocation and role change after asynchronous Discord lookup',async()=>{
 const {createHash}=await import('node:crypto');
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY,display_name TEXT,role TEXT);CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER);CREATE TABLE management_grants(user_id TEXT);CREATE TABLE account_suspensions(user_id TEXT);CREATE TABLE all_order_settlements(order_id TEXT,worker_id TEXT);");
  const token='a'.repeat(72),digest=createHash('sha256').update(token).digest('hex');
  const DB={prepare(q){return {bind(...args){return {async first(){return db.prepare(q).get(...args)||null;}};}};}};
  for(const change of ["DELETE FROM sessions","UPDATE sessions SET expires_at=0","INSERT INTO account_suspensions VALUES('"+id+"')","UPDATE users SET role='customer'","INSERT INTO management_grants VALUES('"+id+"')",null]){
   db.exec("DELETE FROM sessions;DELETE FROM users;DELETE FROM management_grants;DELETE FROM account_suspensions;");
   db.prepare("INSERT INTO users VALUES(?,?,'worker')").run(id,'Fixture');
   db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(digest,id,Math.floor(Date.now()/1000)+900);
   const config={...env,DB,OWNER_DISCORD_ID:'999999999999999999',DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture',DISCORD_MEMBERSHIP_FETCH:async()=>{if(change)db.exec(change);return Response.json({user:{id},roles:[role]});}};
   const res=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/me',{headers:{cookie:'nexo_session='+token}}),config);
   assert.equal(res.status,change?401:200,String(change));
   if(!change)assert.equal((await res.json()).user.role,'worker');
  }
 }finally{db.close();}
});

test('OAuth deadline covers stalled headers and stalled response body, with abort',async()=>{
 for(const body of [false,true]){
  let signal;
  const request=async(_url,options)=>{signal=options.signal;return body?{ok:true,status:200,json:()=>new Promise(()=>{})}:new Promise(()=>{});};
  await assert.rejects(boundedDiscordResponse(request,'https://discord.com/api/oauth2/token',{},20),{name:'TimeoutError'});
  assert.equal(signal.aborted,true);
 }
 const response=await boundedDiscordResponse(async()=>Response.json({ok:true}),'https://discord.com/api/v10/users/@me',{},1000);
 assert.deepEqual(await response.json(),{ok:true});
 const controller=new AbortController();controller.abort();
 await assert.rejects(boundedDiscordResponse(async()=>{throw Error('must not call upstream');},'https://discord.com/api/v10/users/@me',{signal:controller.signal},1000),{name:'TimeoutError'});
});

test('Discord membership deadline fails closed for stalled response headers and body',async()=>{
 for(const body of [false,true]){
  let signal;const fetcher=async(_url,opts)=>{signal=opts.signal;return body?{ok:true,status:200,json:()=>new Promise(()=>{})}:new Promise(()=>{});};
  const checked=await guildMembership({DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture'},id,fetcher,20);
  assert.equal(checked.status,503);assert.equal(discordWorkerRole(checked),false);assert.equal(signal.aborted,true);
  const oauth=await oauthGuildMember(id,'fixture',fetcher,20);
  assert.equal(oauth.status,503);assert.equal(signal.aborted,true);
 }
});

test('dual Management and Penjoki Discord roles remain worker-eligible; Owner is excluded',()=>{const worker='1511392414516903966';assert.equal(discordWorkerRole({status:200,roles:[worker,'1503411734885568653']}),true);assert.equal(discordWorkerRole({status:200,roles:[worker,'1488312583546212382']}),false);assert.equal(discordWorkerRole({status:200,roles:[worker,'1553279763223814204']}),true);assert.equal(discordWorkerRole({status:200,roles:['1503411734885568653']}),false);});

test('dual D1 management grant and verified worker membership preserve management without Owner privilege',async()=>{const {actorCapabilities}=await import('../v4/worker.mjs');const m='1503411734885568653',w='1511392414516903966';const actor={id,role:'management',base_role:'worker'},env={OWNER_DISCORD_ID:'999999999999999999'};assert.deepEqual(actorCapabilities(actor,env,{status:200,roles:[m,w]}),{role:'management',worker_access:true});assert.deepEqual(actorCapabilities(actor,env,{status:200,roles:[m]}),{role:'management',worker_access:false});assert.deepEqual(actorCapabilities(actor,env,{status:503}),{role:'customer',worker_access:false});assert.deepEqual(actorCapabilities({...actor,base_role:'customer'},env,{status:200,roles:[m,w]}),{role:'management',worker_access:false});assert.deepEqual(actorCapabilities(actor,env,{status:200,roles:[m,w,'1488312583546212382']}),{role:'owner',worker_access:false});});

test('OAuth identity and membership reads overlap, but mismatched membership never grants worker access',async()=>{const env={DISCORD_CLIENT_ID:'fixture',DISCORD_CLIENT_SECRET:'fixture',PUBLIC_ORIGIN:'https://nexoraid.example'};let release,started=false;const actor='444444444444444444';const r=await discordIdentity(env,'code',async(url)=>{if(url.endsWith('/token'))return Response.json({access_token:'fixture'});if(url.endsWith('/users/@me'))return new Promise(resolve=>{release=()=>resolve(Response.json({id:actor,username:'fixture'}));});started=true;release();return Response.json({user:{id:'555555555555555555'},roles:['1511392414516903966']});},()=>{},'v',true);assert.equal(started,true);assert.equal(r.user.id,actor);assert.equal(r.membership.status,403);assert.equal(discordWorkerRole(r.membership),false);});

test('WEB-010: fresh OAuth flow recovers after token, identity and membership throttling without creating privileged sessions on failure',async()=>{
 const db=new DatabaseSync(':memory:');try{
  db.exec('PRAGMA foreign_keys=ON');for(const n of (await readdir(new URL('../v4/migrations/',import.meta.url))).filter(x=>x.endsWith('.sql')).sort())db.exec(await readFile(new URL('../v4/migrations/'+n,import.meta.url),'utf8'));
  db.prepare("INSERT INTO users(id,display_name,role,created_at) VALUES(?,'Existing worker','worker',1)").run(id);
  const DB={prepare(sql){return {bind(...args){return {async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null}}}}},async batch(stmts){db.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}};
  const config={...env,DB,OWNER_DISCORD_ID:'999999999999999999',DISCORD_MEMBERSHIP_BOT_TOKEN:'fixture',DISCORD_MEMBERSHIP_FETCH:async()=>Response.json({user:{id},roles:[role]})};
  const start=async()=>{const r=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/auth/login'),config);assert.equal(r.status,303);const cookie=r.headers.getSetCookie()[0].split(';')[0],state=new URL(r.headers.get('location')).searchParams.get('state');return {cookie,state};};
  let blocked='token',calls=0;
  config.DISCORD_OAUTH_FETCH=async url=>{calls++;const kind=url.endsWith('/token')?'token':url.endsWith('/@me')?'identity':'membership';if(kind===blocked)return Response.json({message:'Fixture rate limit'},{status:429});return Response.json(kind==='token'?{access_token:'fixture-token'}:kind==='identity'?{id,username:'fixture'}:{roles:[role]});};
  const callback=(flow,cookie=flow.cookie)=>worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/auth/callback?code=fixture-code&state='+flow.state,{headers:{cookie}}),config);
  const states=new Set();
  for(const stage of ['token','identity','membership']){
   blocked=stage;const flow=await start();states.add(flow.state);
   const failed=await callback(flow);assert.equal(failed.status,303);assert.equal(failed.headers.get('location'),'/portal.html?login_error='+(stage==='membership'?'membership_unavailable':'rate_limited'));
   const cookies=failed.headers.getSetCookie();assert.equal(cookies.length,1);assert.match(cookies[0],/Max-Age=0/);assert.ok(cookies[0].startsWith('nexo_flow_'+flow.state+'='));
   assert.equal(db.prepare('SELECT COUNT(*) n FROM sessions').get().n,0);
   assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(id).role,'worker');
   // Simulate the browser honoring the expired cookie; never retry a used code.
   const prior=calls;const stale=await callback(flow,'');assert.equal(stale.headers.get('location'),'/portal.html?login_error=invalid_state');assert.equal(calls,prior);
  }
  blocked=null;const fresh=await start();assert.equal(states.has(fresh.state),false);
  const recovered=await callback(fresh);assert.equal(recovered.headers.get('location'),'/');const cookie=recovered.headers.getSetCookie().find(x=>x.startsWith('nexo_session=p1.'));assert.ok(cookie);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM sessions').get().n,1);
  const me=await worker.fetch(new Request(env.PUBLIC_ORIGIN+'/api/me',{headers:{cookie:cookie.split(';')[0]}}),config);assert.equal(me.status,200);assert.equal((await me.json()).user.role,'worker');
 }finally{db.close();}
});
