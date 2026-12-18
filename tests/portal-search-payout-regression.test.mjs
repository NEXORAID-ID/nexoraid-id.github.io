import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {searchCatalog,searchKey} from '../v4/portal-ui.mjs';
const src=await readFile(new URL('../v4/portal.mjs',import.meta.url),'utf8');
function elem(text=''){
 const e={textContent:text,children:[],hidden:false,focusCount:0,attributes:{},
 append(...children){for(const child of children){child.parent=e;this.children.push(child);}},
 replaceChildren(){for(const child of this.children)child.parent=null;this.children=[];},
 setAttribute(k,v){this.attributes[k]=v;},focus(){this.focusCount++;},
 get isConnected(){return this.root===true||Boolean(this.parent?.isConnected);}};
 return e;
}
const button=(host,label,fn)=>{const b=elem(label);b.click=fn;host.append(b);return b;};
const descendants=(root)=>root.children.flatMap(c=>[c,...descendants(c)]);
const searchSource=src.slice(src.indexOf('function globalSearch(){'),src.indexOf("$('globalSearch').addEventListener('input',globalSearch);"));
function searchFixture({role='customer',requestKey=null,sessionInvalid=false,cartKey=null,checkoutBusy=false}={}){
 const nodes={globalSearch:elem(),globalResults:elem(),service:elem(),filter:elem(),orderSearch:elem()};
 nodes.globalSearch.value='fixture';nodes.service.value='original';
 const cart=[],views=[],context={user:{role},sessionInvalid,requestKey,cartKey,checkoutBusy,cart,catalog:Array.from({length:10},(_,i)=>({id:'fixture'+i,name:'Fixture '+i})),searchKey,searchCatalog,$:k=>nodes[k],document:{querySelectorAll:()=>[]},button,pn:elem,rentalBlocked:()=>false,customerMode:()=>role==='customer'||role==='seller',assertNoPendingCart:()=>{if(requestKey||cartKey||checkoutBusy)throw Error('pending checkout');},persistDraft:()=>{},view:async v=>views.push(v),load:async()=>{},basketSource:false,checkoutFocus:false};
 const render=runInNewContext(searchSource+'\nglobalSearch;',context);render();
 return {nodes,cart,views,render,context};
}
test('WEB-239 search shows eight catalog results with overflow indicator',()=>{
 const f=searchFixture();const results=f.nodes.globalResults.children;
 assert.equal(results.filter(x=>x.textContent.startsWith('Layanan:')).length,8);
 assert.ok(results.some(x=>/Lebih dari 8 layanan/.test(x.textContent)));
});
test('global search cannot change pending checkout product or route to a hidden request form',async()=>{
 for(const options of [{requestKey:{id:'pending'}},{role:'owner',requestKey:{id:'pending'}},{cartKey:'pending'},{checkoutBusy:true}]){
  const f=searchFixture(options),hit=f.nodes.globalResults.children.find(x=>x.textContent.startsWith('Layanan:'));
  await assert.rejects(hit.click(),/pending checkout/);
  assert.equal(f.nodes.service.value,'original');assert.equal(f.cart.length,0);assert.equal(f.views.length,0);
 }
});
test('global search hides and collapses results when session is invalid',()=>{
 const f=searchFixture({sessionInvalid:true});assert.equal(f.nodes.globalResults.hidden,true);
 assert.equal(f.nodes.globalSearch.attributes['aria-expanded'],'false');assert.equal(f.nodes.globalResults.children.length,0);
});
const payoutSource=src.slice(src.indexOf('async function workspaceView('),src.indexOf('let supportFilter=')).replaceAll("import('./portal-owner.mjs')","ownerModule()");
function payoutFixture(role='owner'){
 const host=elem(),title=elem();host.root=true;title.root=true;const ledger=[],calls=[];
 const context={user:{role,worker_access:role==='worker'},sessionInvalid:false,$:k=>k==='workspaceBody'?host:title,viewData:async(h,read)=>{const data=await read();h.replaceChildren();return data;},
 api:async path=>{calls.push(path);if(path==='workspace/cash-ledger')return new Promise(r=>ledger.push(r));
  return {balance:{earned:100,pending:0,paid:0,available:20,refund_recovery_due:80},items:[{id:path,worker_id:'worker',state:'paid',amount:10}],next:path.includes('?')?null:'next'};},
 node:(_tag,text)=>elem(text),pn:elem,hn:elem,sn:elem,smn:elem,an:()=>elem(),money:String,wib:String,button,fields:(h,label)=>h.append(elem(label)),
 ownerModule:async()=>({renderCashHistory:()=>{},renderExpenses:async({host:h})=>h.append(elem('Expense section'))}),expenseCategoryLabel:String};
 const render=runInNewContext(payoutSource+'\nworkspaceView;',context);return {host,calls,ledger,render};
}
const tick=()=>new Promise(setImmediate);
test('WEB-167/263 personal payout cursor and refund recovery amount render in actual workspace view',async()=>{
 const f=payoutFixture('worker');await f.render();assert.ok(descendants(f.host).some(x=>x.textContent.includes('Komisi yang perlu dipulihkan setelah refund: 80')));
 await descendants(f.host).find(x=>x.textContent==='Halaman pencairan berikutnya').click();
 assert.deepEqual(f.calls,['workspace/payouts','workspace/payouts?before=next']);assert.equal(descendants(f.host).filter(x=>x.textContent.includes('Komisi yang perlu dipulihkan')).length,1);
});
test('WEB-168 older owner payout page cannot append duplicate cash/expense forms after cursor advances',async()=>{
 const f=payoutFixture(),first=f.render();await tick();
 const next=descendants(f.host).find(x=>x.textContent==='Halaman pencairan berikutnya').click();await tick();
 assert.equal(f.ledger.length,2);
 const cash={opening:{amount:100},incoming:20,outgoing:5,estimated_balance:115};
 f.ledger[1](cash);await next;f.ledger[0](cash);await first;
 assert.deepEqual(f.calls.filter(p=>p.startsWith('workspace/payouts')),['workspace/payouts','workspace/payouts?before=next']);
 for(const label of ['Rekonsiliasi arus kas','Catat biaya operasional','Expense section'])assert.equal(descendants(f.host).filter(x=>x.textContent===label).length,1);
});
