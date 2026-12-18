import test from 'node:test';
import assert from 'node:assert/strict';
import {renderCatalogImages} from '../v4/portal-catalog-images.mjs';
function fixture(refresh=async()=>{}){
 const elements=[];
 function node(tag,text){
  const attrs=new Map();
  const el={tag,textContent:text,children:[],options:[],files:[],value:'',isConnected:true,
   append(...children){this.children.push(...children);if(tag==='select'){this.options.push(...children);if(!this.value)this.value=children[0]?.value||'';}},
   prepend(child){this.children.unshift(child);},
   setAttribute(k,v){attrs.set(k,v);},getAttribute(k){return attrs.get(k);},removeAttribute(k){attrs.delete(k);},
   closest(){return null;},querySelector(){return null;}};
  elements.push(el);return el;
 }
 const host=node('div','');
 renderCatalogImages({host,services:[{id:'product',name:'Product',image_revision:'old',enabled:true}],node,api:async()=>{},refresh});
 const by=(tag,pred=()=>true)=>elements.find(e=>e.tag===tag&&pred(e));
 const form=by('form'),file=by('input',e=>e.type==='file'),approve=by('input',e=>e.type==='checkbox');
 const save=by('button',e=>e.type==='submit'),remove=by('button',e=>e.type==='button'),select=by('select'),feedback=by('p',e=>e.getAttribute('role')==='status');
 file.files=[{type:'image/png',size:10}];approve.checked=true;
 const submit=async()=>{await form.onsubmit({preventDefault(){}});await new Promise(setImmediate);};
 return {form,save,remove,select,feedback,submit};
}
test('catalog image committed but refresh failed blocks stale revision retry',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async()=>{calls++;return Response.json({ok:true});};
  const f=fixture(async()=>{throw Error('private upstream detail');});
  await f.submit();assert.equal(f.save.disabled,true);assert.equal(f.remove.disabled,true);assert.equal(f.select.disabled,true);
  assert.match(f.feedback.textContent,/tersimpan.*Muat ulang/i);
  assert.doesNotMatch(f.feedback.textContent,/private/);
  await f.submit();assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
test('catalog image uncertain transport blocks retry until fresh catalog is loaded',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async()=>{calls++;throw Error('secret transport detail');};
  const f=fixture();await f.submit();assert.equal(f.save.disabled,true);assert.match(f.feedback.textContent,/belum terverifikasi.*Muat ulang/i);assert.doesNotMatch(f.feedback.textContent,/secret/);
  await f.submit();assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
test('catalog image definitive validation rejection allows corrected retry',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async()=>{calls++;return Response.json({ok:false,error:'Invalid image'},{status:415});};
  const f=fixture();await f.submit();assert.equal(f.save.disabled,false);assert.equal(f.select.disabled,false);assert.equal(f.remove.disabled,false);
  await f.submit();assert.equal(calls,2);
 }finally{globalThis.fetch=original;}
});
