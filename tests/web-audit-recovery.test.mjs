import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('storefront catalog failure offers a retry and still fences checkout',async()=>{
 const s=await read('app.js');assert.match(s,/retry\.textContent='Coba lagi'/);assert.match(s,/retry\.addEventListener\('click',\(\)=>location\.reload\(\)\)/);assert.match(s,/if\(!catalogue\.live\)/);
});
test('portal timestamps consistently use WIB',async()=>{
 const s=await read('v4/portal.mjs');assert.doesNotMatch(s,/new Date\([^)]*\)\.toLocaleString\('id-ID'\)/);assert.match(s,/timeZone:'Asia\/Jakarta'/);
});
test('order and ticket polling expose transient failures without changing payment state',async()=>{
 const portal=await read('v4/portal.mjs'),ticket=await read('v4/portal-customer-sync.mjs');assert.match(portal,/Status terbaru belum dapat diperiksa/);assert.match(ticket,/data-ticket-poll-error/);assert.match(ticket,/Tautan yang ditampilkan adalah status terakhir/);
});

test('dashboard initialization isolates unavailable catalog and order listing',async()=>{const s=await read('v4/portal.mjs');assert.ok(s.includes('const cat=refreshCatalog().catch(()=>{})'));assert.ok(s.includes("await load().then(()=>status('Terhubung.')).catch(()=>{});await cat"));assert.ok(s.includes('if(!raw||!catalog.length)return !!raw'));assert.ok(s.includes('catch{showLoadError(host,shopView);return;}'));});

test('online event does not claim backend success before an authenticated order read',async()=>{const s=await read('v4/portal.mjs');const connection=s.match(/function syncConnection\(\)\{[^}]*\}/)?.[0];assert.ok(connection);assert.doesNotMatch(connection,/status\(/);assert.ok(s.includes("await load().then(()=>status('Terhubung.')).catch(()=>{})"));});

test('private assigned WhatsApp is revoked offline, on hidden page and after an in-flight stale result',async()=>{
 const {createCustomerSync,revokeAssignedContact}=await import('../v4/portal-customer-sync.mjs');
 const id='00000000-0000-4000-8000-000000000001',nav={onLine:true},events={},listeners={};
 const el=(tag='p')=>({tagName:tag.toUpperCase(),dataset:{},children:[],classList:{add(){}},isConnected:true,textContent:'',setAttribute(){},append(...children){this.children.push(...children);for(const c of children)c.parent=this;},replaceChildren(...children){this.children=[];this.append(...children);},get firstElementChild(){return this.children[0]},querySelector(sel){return this.children.find(c=>sel==='[data-assigned-worker-contact]'?c.dataset.assignedWorkerContact:sel==='[data-ticket-poll-error]'?c.dataset.ticketPollError:false)||null;},remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}});
 const box=el('section');box.dataset.orderId=id;
 const detail={dataset:{orderMode:'buyer'},querySelector:()=>box};
 const doc={hidden:false,createElement:el,addEventListener:(n,f)=>listeners[n]=f};
 const originals=Object.fromEntries(['window','document','navigator'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 try{
  for(const [k,v] of Object.entries({window:{addEventListener:(n,f)=>events[n]=f},document:doc,navigator:nav}))Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});
  let finish,reads=0;
  const sync=createCustomerSync({$:n=>n==='orderDialog'?{open:true}:detail,api:()=>{reads++;return new Promise(r=>finish=r)},button:()=>{},state:()=>({sessionInvalid:false,detailId:id,detailSerial:1})});
  const linked={sync:'delivered',ticket:{guild_id:'123456789012345678',channel_id:'123456789012345679'},assigned_whatsapp:'6281234567890'};
  sync.renderCustomerTicket(box,linked,false,id);
  assert.equal(new URL(box.querySelector('[data-assigned-worker-contact]').href).pathname,'/6281234567890');
  const pending=sync.pollCustomerTicket();nav.onLine=false;events.offline();
  assert.equal(box.querySelector('[data-assigned-worker-contact]'),null);
  assert.ok(box.children.some(c=>c.href?.includes('wa.me/6281374347075')));
  nav.onLine=true;finish(linked);await pending;
  assert.equal(box.querySelector('[data-assigned-worker-contact]'),null);
  const fresh=sync.pollCustomerTicket();finish(linked);await fresh;
  assert.ok(box.querySelector('[data-assigned-worker-contact]'));
  doc.hidden=true;listeners.visibilitychange();
  assert.equal(box.querySelector('[data-assigned-worker-contact]'),null);
  assert.equal(revokeAssignedContact(box,id),false);
  await sync.pollCustomerTicket();assert.equal(reads,2);
 }finally{for(const [k,d] of Object.entries(originals)){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}}
});

test('WEB-301: invalid or ambiguous query handoff never revives a previous order or view',async()=>{
 const {captureQueryHandoff,takeQueryHandoff,orderHandoff,storefrontView}=await import('../v4/portal-core.mjs');
 const id='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 for(const [name,validate,oldValue,newValue] of [['order',orderHandoff,id,other],['view',storefrontView,'orders','shop']]){
  for(const raw of [name+'=',name+'=invalid',name+'='+newValue+'&'+name+'='+oldValue]){
   const query=new URLSearchParams(raw);data.set(name,oldValue);
   captureQueryHandoff(storage,name,query,name,validate);
   assert.equal(data.has(name),false);
   data.set(name,oldValue);
   assert.equal(takeQueryHandoff(storage,name,query,name,validate),null);
   assert.equal(data.has(name),false);
  }
  data.set(name,oldValue);const direct=new URLSearchParams(name+'='+newValue);
  captureQueryHandoff(storage,name,direct,name,validate);
  assert.equal(takeQueryHandoff(storage,name,new URLSearchParams(),name,validate),newValue);
  assert.equal(takeQueryHandoff(storage,name,new URLSearchParams(),name,validate),null);
  assert.equal(takeQueryHandoff(null,name,direct,name,validate),newValue);
 }
});
