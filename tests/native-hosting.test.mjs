import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDatabase} from '../hosting/sqlite.mjs';
import {createApp} from '../hosting/server.mjs';
import {once} from 'node:events';
test('native sqlite schema, atomic rollback and prepared binding',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'nexo-test-'));
 try{
  assert.throws(()=>openDatabase(join(dir,'no.sqlite')),/Database missing/);
  const {db,close}=openDatabase(join(dir,'web.sqlite'),{allowFresh:true});
  try{
   assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM d1_migrations').first('n'),25);
   await assert.rejects(db.batch([db.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,?)').bind('fixture','test',1),db.prepare('INSERT INTO missing_table VALUES(1)')]));
   assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM users').first('n'),0);
   assert.equal((await db.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,?)').bind('fixture','test',1).run()).meta.changes,1);
  }finally{close();}
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('real native HTTP health, local catalog, maintenance, private paths',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'nexo-http-'));
 let server;
 try{
 server=await createApp({PUBLIC_ORIGIN:'https://example.invalid',OWNER_DISCORD_ID:'111111111111111111',DISCORD_CLIENT_ID:'222222222222222222',DISCORD_CLIENT_SECRET:'synthetic',DISCORD_MEMBERSHIP_BOT_TOKEN:'synthetic',NEXORAID_BOT_API_KEY:'a'.repeat(64),NEXORAID_TICKET_MACHINE_KEY:'b'.repeat(64),NEXORAID_ALLOW_FRESH_DB:'true',NEXORAID_DATA_DIR:dir,MAINTENANCE_MODE:'true'});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 const h=await (await fetch(origin+'/api/health')).json();
 assert.equal(h.schema,25);assert.equal(h.maintenance,true);assert.equal(h.database_ready,true);
 const c=await (await fetch(origin+'/api/catalog')).json();assert.equal(c.catalog_revision,1);assert.equal(c.services.length,501);
 assert.equal((await fetch(origin+'/api/auth/login',{redirect:'manual'})).status,503);
 for(const p of ['/hosting/server.mjs','/v4/worker.mjs','/.env','/nexoraid.sqlite'])assert.equal((await fetch(origin+p)).status,404);
 const home=await (await fetch(origin+'/')).text();assert.match(home,/NEXORAID/);
 const login=await (await fetch(origin+'/login.html')).text();assert.match(login,/href="\/api\/auth\/login"/);
 }finally{if(server)await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});}
});
