import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../v4/worker.mjs';
const origin='https://nexoraid.example',token='a'.repeat(72);
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,'0')).join('');
function fixture(){
 const deleted=[];
 return {deleted,env:{PUBLIC_ORIGIN:origin,MAINTENANCE_MODE:'true',DB:{prepare(sql){assert.equal(sql,'DELETE FROM sessions WHERE token_hash=?');return {bind(value){return {async run(){deleted.push(value);return {meta:{changes:0}};}};}};}}}};
}
function req(cookie,requestOrigin=origin){return new Request(origin+'/api/auth/logout',{method:'POST',headers:{origin:requestOrigin,...(cookie?{cookie}:{})}});}
test('logout is idempotent during maintenance, even with an expired token',async()=>{
 const {env,deleted}=fixture();
 for(let i=0;i<2;i++){
  const r=await worker.fetch(req('nexo_session='+token),env);
  assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});
  for(const name of ['nexo_session','nexo_state','nexo_pkce']){
   const c=r.headers.getSetCookie().find(v=>v.startsWith(name+'='));
   assert.ok(c);assert.match(c,/Max-Age=0/);assert.match(c,/HttpOnly/);assert.match(c,/Secure/);assert.match(c,/SameSite=Lax/);
  }
 }
 assert.deepEqual(deleted,[await hash(token),await hash(token)]);
});
test('missing or malformed token does not query database',async()=>{
 const {env,deleted}=fixture();
 for(const c of ['', 'nexo_session=malformed'])assert.equal((await worker.fetch(req(c),env)).status,200);
 assert.deepEqual(deleted,[]);
});
test('cross-origin logout cannot revoke token',async()=>{
 const {env,deleted}=fixture();
 assert.equal((await worker.fetch(req('nexo_session='+token,'https://other.example'),env)).status,403);
 assert.deepEqual(deleted,[]);
});
