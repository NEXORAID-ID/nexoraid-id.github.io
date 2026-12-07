import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import worker from '../v4/worker.mjs';
import {productImageHTML} from '../catalog.js';
import {catalogImagesReady} from '../v4/catalog-product-images.mjs';
const origin='https://fixture.invalid',owner='111111111111111111',buyer='222222222222222222',id='optiwindows';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC','base64');
test('candidate image manager is owner-only, revision guarded, publicly readable only for enabled SKUs and isolated from finance',async()=>{
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 try{
 const dir=new URL('../v4/migrations/',import.meta.url);
 for(const name of (await readdir(dir)).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,4))<=29).sort())sql.exec(await readFile(new URL(name,dir),'utf8'));
 const DB={prepare(q){return {args:[],bind(...args){this.args=args;return this;},async first(){return sql.prepare(q).get(...this.args)||null;},async all(){return {results:sql.prepare(q).all(...this.args)};},runSync(){return {meta:{changes:Number(sql.prepare(q).run(...this.args).changes)}};},async run(){return this.runSync();}};},async batch(stmts){sql.exec('BEGIN');try{const out=stmts.map(s=>s.runSync());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const cookies={};
 for(const actor of [owner,buyer]){
  sql.prepare("INSERT INTO users(id,display_name,role,created_at) VALUES(?,?,'customer',1)").run(actor,'Synthetic');
  const token=crypto.randomUUID()+crypto.randomUUID();cookies[actor]='nexo_session='+token;
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,'0')).join('');
  sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash,actor,Math.floor(Date.now()/1000)+3600);
 }
 const env={DB,PUBLIC_ORIGIN:origin,OWNER_DISCORD_ID:owner,CATALOG_IMAGES_ENABLED:'true',DISCORD_MEMBERSHIP_BOT_TOKEN:'synthetic',DISCORD_MEMBERSHIP_FETCH:async url=>Response.json({user:{id:url.split('/').at(-1)},roles:[]})};
 const call=(actor,path,{body,revision='none',approved='yes',method='GET',overrides={},contentType='image/png',requestOrigin=origin}={})=>worker.fetch(new Request(origin+'/api/'+path,{method,headers:{...(actor?{cookie:cookies[actor]}:{}),origin:requestOrigin,'content-type':contentType,'x-catalog-image-revision':revision,'x-catalog-image-approved':approved},...(body===undefined?{}:{body})}),{...env,...overrides});
 const upload=(actor,revision='none',extra={})=>call(actor,'business/catalog-images/'+id,{method:'POST',body:png,revision,...extra});
 const getImage=revision=>call(null,'catalog/images/'+id+'?rev='+revision);
 const remove=revision=>call(owner,'business/catalog-images/'+id+'/remove',{method:'POST',revision});
 assert.equal(await catalogImagesReady(DB),false);assert.equal((await upload(owner)).status,503);
 sql.exec(await readFile(new URL('../v4/candidates/catalog-product-images.sql',import.meta.url),'utf8'));assert.equal(await catalogImagesReady(DB),true);
 assert.equal((await upload(owner,'none',{overrides:{CATALOG_IMAGES_ENABLED:'false'}})).status,503);
 assert.equal((await upload(buyer)).status,403);
 assert.equal((await upload(owner,'none',{approved:'no'})).status,400);
 assert.equal((await upload(owner,'none',{body:Buffer.alloc(24)})).status,400);
 assert.equal((await upload(owner,'none',{requestOrigin:'https://foreign.invalid'})).status,403);
 assert.equal((await upload(owner,'none',{overrides:{MAINTENANCE_MODE:'true'}})).status,503);
 const one=await upload(owner);assert.equal(one.status,200);const first=(await one.json()).revision;
 assert.equal((await upload(owner)).status,409);
 const publicImage=await getImage(first);assert.equal(publicImage.status,200);assert.equal(publicImage.headers.get('content-type'),'image/png');assert.equal(publicImage.headers.get('cache-control'),'no-store');assert.deepEqual(Buffer.from(await publicImage.arrayBuffer()),png);
 const catalog=await (await call(null,'catalog')).json();const product=catalog.services.find(s=>s.id===id);assert.equal(product.image_revision,first);assert.equal(product.bytes,undefined);assert.equal(product.actor_id,undefined);assert.match(productImageHTML(product),/\/api\/catalog\/images\/optiwindows\?rev=/);
 const privateList=await (await call(owner,'business/catalog?all=1')).json();assert.equal(privateList.image_manager_enabled,true);assert.equal(privateList.services.find(s=>s.id===id).image_revision,first);
 const two=await upload(owner,first);assert.equal(two.status,200);const second=(await two.json()).revision;assert.notEqual(second,first);
 assert.equal((await getImage(first)).status,404);assert.equal((await remove(first)).status,409);
 sql.prepare("INSERT INTO catalog_overrides VALUES(?,?,?,?,?,?)").run(id,150000,0,0,owner,1);
 assert.equal((await getImage(second)).status,404);assert.equal((await (await call(null,'catalog')).json()).services.some(s=>s.id===id),false);
 assert.equal((await remove(second)).status,200);assert.equal((await getImage(second)).status,404);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM audit_events WHERE action IN ('catalog:image_published','catalog:image_removed')").get().n,3);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM orders').get().n,0);
 for(let n=0;n<32;n++)sql.prepare("INSERT INTO catalog_product_images VALUES(?,?,'image/png',zeroblob(524288),?,1)").run('fixture-'+n,crypto.randomUUID(),owner);
 assert.equal((await upload(owner)).status,409);assert.equal(sql.prepare('SELECT COUNT(*) n FROM catalog_product_images').get().n,32);
 }finally{sql.close();}
});
