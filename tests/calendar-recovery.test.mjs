import test from 'node:test';
import assert from 'node:assert/strict';
import {renderCalendar} from '../v4/portal-customer-sync.mjs';

function fixture(read){
 let loadingCount=0,errorCount=0,finished=0,current=true;
 const month={value:'2026-12'},rows=[];
 const host={replaceChildren(){rows.length=0;},append(...values){rows.push(...values);},querySelector(){return null;}};
 const retry=()=>Promise.resolve();
 const params={$:k=>k==='calendarBody'?host:month,api:read,pn:text=>text,hn:text=>text,sn:text=>text,an:()=>({append(){},dataset:{}}),button(){},detail(){},deadlineLabel:()=>'',statuses:{},catalogById:new Map(),loading(){loadingCount++;},finishLoading(){finished++;},showLoadError(h,r){assert.equal(h,host);assert.equal(r,retry);errorCount++;},current:()=>current,isExpired:()=>false,retry};
 return {params,rows,stale(){current=false;},counts:()=>[loadingCount,errorCount,finished]};
}

test('malformed calendar payloads leave loading state and expose retry',async()=>{
 for(const response of [null,{items:[{id:'a',due_at:Number.MAX_SAFE_INTEGER}]},{items:[],next:'invalid'}]){
  const f=fixture(async()=>response);
  await assert.rejects(renderCalendar(f.params),/Halaman kalender tidak valid/);
  assert.deepEqual(f.counts(),[1,1,0]);
 }
});
test('stale calendar failures do not overwrite a newer view',async()=>{
 let reject;const f=fixture(()=>new Promise((_,r)=>{reject=r;}));
 const pending=renderCalendar(f.params);f.stale();reject(Error('network'));
 await pending;assert.deepEqual(f.counts(),[1,0,0]);
});
test('valid empty calendar finishes loading',async()=>{
 const f=fixture(async()=>({items:[],next:null}));
 await renderCalendar(f.params);
 assert.deepEqual(f.counts(),[1,0,1]);
 assert.deepEqual(f.rows,['Tidak ada tenggat pada bulan ini.']);
});
