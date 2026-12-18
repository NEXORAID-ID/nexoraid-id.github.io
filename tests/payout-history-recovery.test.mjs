import test from 'node:test';
import assert from 'node:assert/strict';
import {renderPayoutHistory} from '../v4/portal-seller-payout.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const row=(n,t=100)=>({intent_id:id(n),order_id:id(n+100),amount:500,transferred_at:t,reconciliation_required:0,overpaid_amount:0});
const page=(items,next=null)=>({summary:{recorded_paid:500,reconciliation_exposure:0,reconciliation_count:0},items,next});
test('payout history rejects malformed and overlapping pages atomically and preserves retry',async t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;});
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({dataset:{}})}});
 const host={isConnected:true,children:[],replaceChildren(...x){this.children=x;},append(...x){this.children.push(...x);},querySelector(){return this.children.find(x=>x?.dataset?.manualHistoryMore);}};
 let response=page([row(1)],id(1)),calls=0;
 const button=(wrap,_label,fn)=>{wrap.click=fn;wrap.remove=()=>{host.children=host.children.filter(x=>x!==wrap);};};
 await renderPayoutHistory({host,api:async()=>{calls++;return response;},path:'team/fixture',money:String,pn:String,button});
 const control=host.children.at(-1),baseline=[...host.children];
 for(const bad of [page([row(2,99),{...row(3,98),transferred_at:Infinity}]),page([row(1)]),page([row(2,101)]),page([row(2,99)],id(3)),{...page([row(2,99)]),summary:null}]){
  response=bad;await assert.rejects(control.click(),/Halaman payout tidak valid/);assert.deepEqual(host.children,baseline);
 }
 response=page([row(2,99)]);await Promise.all([control.click(),control.click()]);assert.equal(host.children.length,5);assert.equal(calls,7);
 await control.click();assert.equal(calls,7);
});
