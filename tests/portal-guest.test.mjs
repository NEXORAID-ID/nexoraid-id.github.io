import test from 'node:test';
import assert from 'node:assert/strict';
test('guest module preserves checkout handoff before making login clickable, with no API calls',async()=>{
 const old={location:globalThis.location,document:globalThis.document,sessionStorage:globalThis.sessionStorage,history:globalThis.history,window:globalThis.window,addEventListener:globalThis.addEventListener,fetch:globalThis.fetch};
 const storage=new Map(),status={},login={hidden:true};let navigation=0;
 try{
  globalThis.location={pathname:'/portal.html',search:'?view=shop&from=basket',hash:'#cart='+encodeURIComponent(JSON.stringify([{service_id:'windows-license',quantity:2}]))};
  globalThis.document={getElementById:id=>id==='status'?status:id==='login'?login:null};
  globalThis.sessionStorage={setItem(k,v){assert.equal(login.hidden,true);storage.set(k,v);}};
  globalThis.history={replaceState(){navigation++;}};
  globalThis.window={isSecureContext:false};globalThis.addEventListener=()=>{};globalThis.fetch=()=>assert.fail('Guest must not call API');
  await import('../v4/portal-guest.mjs?test=checkout');
  assert.equal(storage.get('nexo-storefront-view-v1'),'shop');
  assert.deepEqual(JSON.parse(storage.get('nexo-storefront-handoff-v1')),[{service_id:'windows-license',quantity:2}]);
  assert.equal(storage.get('nexo-storefront-handoff-v1:source'),'basket');
  assert.equal(login.hidden,false);assert.equal(navigation,1);
 }finally{for(const [k,v] of Object.entries(old))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
});

test('invalid guest deep links and malformed carts discard stale redirect state before OAuth',async()=>{
 const keys=['nexo-order-handoff-v1','nexo-storefront-view-v1','nexo-storefront-handoff-v1','nexo-storefront-handoff-v1:source'];
 const old={location:globalThis.location,document:globalThis.document,sessionStorage:globalThis.sessionStorage,history:globalThis.history,window:globalThis.window,addEventListener:globalThis.addEventListener};
 const storage=new Map(keys.map(k=>[k,'old'])),status={},login={hidden:true};
 try{
  globalThis.location={pathname:'/portal.html',search:'?view=shop&view=orders&order=invalid',hash:'#cart=%XX'};
  globalThis.document={getElementById:id=>id==='status'?status:id==='login'?login:null};
  globalThis.sessionStorage={setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  globalThis.history={replaceState(){}};globalThis.window={isSecureContext:false};globalThis.addEventListener=()=>{};
  await import('../v4/portal-guest.mjs?test=invalid');
  assert.equal(storage.size,0);assert.equal(login.hidden,false);assert.match(status.textContent,/Pilihan belanja tidak dapat disimpan/);
 }finally{for(const [k,v] of Object.entries(old))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
});

test('duplicate storefront source parameters never mark a handoff as a source basket',async()=>{
 const old=Object.fromEntries(['location','document','sessionStorage','history','window','addEventListener'].map(k=>[k,globalThis[k]])),m=new Map(),login={hidden:true};
 try{
 globalThis.location={pathname:'/portal.html',search:'?from=basket&from=direct',hash:'#cart='+encodeURIComponent(JSON.stringify([{service_id:'windows-license',quantity:1}]))};
 globalThis.document={getElementById:id=>id==='login'?login:null};globalThis.sessionStorage={setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};globalThis.history={replaceState(){}};globalThis.window={isSecureContext:false};globalThis.addEventListener=()=>{};
 await import('../v4/portal-guest.mjs?test=ambiguous-source');assert.equal(m.get('nexo-storefront-handoff-v1:source'),'direct');assert.equal(login.hidden,false);
 }finally{for(const [k,v] of Object.entries(old))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
});

test('history restrictions preserve the cart and login after an OAuth error',async t=>{
 const storage=new Map(),login={hidden:true},status={};
 const globals={
  sessionStorage:{setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  location:{pathname:'/portal.html',search:'?login_error=provider_error',hash:'#cart='+encodeURIComponent(JSON.stringify([{service_id:'windows-license',quantity:2}]))},
  document:{getElementById:id=>id==='status'?status:id==='login'?login:null},
  history:{replaceState(){throw new DOMException('Blocked','SecurityError');}},
  window:{isSecureContext:false},addEventListener:()=>{}
 };
 for(const [key,value] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,key);
  t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
  Object.defineProperty(globalThis,key,{value,configurable:true});
 }
 await import('../v4/portal-guest.mjs?test=restricted-history');
 assert.equal(login.hidden,false);
 assert.match(status.textContent,/Discord/);
 assert.deepEqual(JSON.parse(storage.get('nexo-storefront-handoff-v1')),[{service_id:'windows-license',quantity:2}]);
});
