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
