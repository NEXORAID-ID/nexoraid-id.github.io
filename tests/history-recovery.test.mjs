import test from 'node:test';
import assert from 'node:assert/strict';
import {timelineEvents,loadOlderMessages} from '../v4/portal-history.mjs';

test('malformed or overlapping history pages retain retry and render no partial rows',async()=>{
 const actions=[],nodes=[];
 const node=()=>({children:[],isConnected:true,append(...x){this.children.push(...x);}});
 const button=(host,label,fn)=>{const control={removed:false,remove(){this.removed=true;}};actions.push({fn,control});return control;};
 let page;
 const root=timelineEvents({events:[{id:100,action:'order:create',created_at:1}],events_next:100},{node,pn:String,hn:String,wib:String,statuses:{},api:async()=>page,button,id:'order'});
 const list=root.children[1],entry=actions[0];
 for(const events of [[{id:99,action:'claim',created_at:1},null],[{id:100,action:'claim',created_at:1}],[{id:99,action:'claim',created_at:1},{id:99,action:'claim',created_at:1}],[{id:99,action:'claim',created_at:1},{id:98,action:null,created_at:1}]]){
  page={events,events_next:null};await assert.rejects(entry.fn(),/Halaman riwayat tidak valid/);
  assert.equal(entry.control.removed,false);assert.equal(list.children.length,1);
 }
 page={events:[{id:99,action:'claim',created_at:1}],events_next:98};
 await assert.rejects(entry.fn(),/Halaman riwayat tidak valid/);
 page={events:[{id:99,action:'claim',created_at:1}],events_next:null};
 await entry.fn();assert.equal(entry.control.removed,true);assert.equal(list.children.length,2);
});
test('buyer pagination fails closed for unknown message visibility',async()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'document'),rendered=[];
 try{
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createDocumentFragment:()=>({items:[],append(x){this.items.push(x);}})}});
  const row=visibility=>({actor_id:'buyer',visibility,message:visibility,created_at:1});
  const data={messages_next:100};
  await loadOlderMessages({panel:{isConnected:true,querySelectorAll:()=>[]},messages:{prepend:f=>rendered.push(...f.items)},data,path:'fixture/',api:async()=>({messages:['shared','internal','unexpected',undefined].map(row),messages_next:null}),an:()=>({append(...x){this.rows=x;}}),pn:String,smn:String,wib:String,user:{id:'buyer'},buyerView:true});
  assert.equal(rendered.length,1);assert.equal(rendered[0].rows[1],'shared');
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;}
});
