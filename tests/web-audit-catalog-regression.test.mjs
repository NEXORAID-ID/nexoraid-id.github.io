import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {services} from '../services-data.js';
import {catalogParentId,queryCatalog,fixedPriceValue} from '../catalog.js';
import {mergeLiveCatalog} from '../live-catalog.js';

const response=rows=>({catalog_revision:1,services:rows});
const rows=services.map(s=>({...s,enabled:true}));
const parents=[...new Set(services.map(catalogParentId).filter(Boolean))];

test('WEB-291: exact SKU is the first result across the complete baseline catalog',()=>{
 for(const s of services)assert.equal(queryCatalog(services,{query:s.id}).rows[0]?.id,s.id,s.id);
});

test('WEB-289/290: all variant families derive minimum price and block empty families',()=>{
 const groups=new Map();
 for(const s of services){const parent=catalogParentId(s);if(parent){const list=groups.get(parent)||[];list.push(s);groups.set(parent,list);}}
 assert.ok(parents.length>0);
 const changed=rows.map(s=>catalogParentId(s)?{...s,price:'Rp99.999'}:s);
 const merged=new Map(mergeLiveCatalog(services,response(changed)).map(s=>[s.id,s]));
 const disabled=rows.map(s=>catalogParentId(s)?{...s,enabled:false}:s);
 const empty=new Map(mergeLiveCatalog(services,response(disabled)).map(s=>[s.id,s]));
 for(const parent of parents){
  assert.equal(merged.get(parent)?.price,'Mulai Rp99.999',parent);
  assert.equal(empty.get(parent)?.orderable,false,parent);
  assert.equal(empty.get(parent)?.price,'Belum tersedia',parent);
 }
});

test('WEB-011: disabled orderability on live custom product is preserved',()=>{
 const custom={id:'custom-regression',enabled:true,registry_product:true,category:'software',name:'Test',desc:'Test',price:'Rp1.000',unit_amount:1000,orderable:false};
 const [item]=mergeLiveCatalog([],response([custom]));
 assert.equal(item.orderable,false);
});

test('WEB-292: static build preserves the live price list mount',async()=>{
 const source=await readFile(new URL('../scripts/build.mjs',import.meta.url),'utf8');
 assert.ok(source.includes("()=>'<div id=\"priceListStatic\">'+priceTable+'</div>'"));
});

test('WEB-012: one malformed custom record cannot hide healthy baseline or other custom products',()=>{
 const valid={id:'custom-good-product',enabled:true,registry_product:true,category:'software',name:'Fixture',desc:'Fixture',price:'Rp1.000',unit_amount:1000};
 const bad={...valid,id:'custom-bad-product',unit_amount:-1};
 const diagnostics={};const merged=mergeLiveCatalog(services,response([...rows,valid,bad]),diagnostics);
 assert.equal(diagnostics.quarantined,1);assert.ok(merged.some(x=>x.id===valid.id));assert.ok(merged.some(x=>x.id==='optiwindows'));assert.ok(!merged.some(x=>x.id===bad.id));
 assert.throws(()=>mergeLiveCatalog([],response([bad])),/No valid/);
});

test('malformed rows are quarantined without crashing healthy catalog, duplicates still fail closed',()=>{
 const good={id:'custom-healthy',registry_product:true,enabled:true,category:'software',name:'Test',desc:'Test',price:'Rp1.000',unit_amount:1000},diagnostics={};
 assert.deepEqual(mergeLiveCatalog([],response([null,false,{},[],good]),diagnostics).map(x=>x.id),[good.id]);assert.equal(diagnostics.quarantined,4);
 assert.throws(()=>mergeLiveCatalog([],response([null,{}])),/No valid/);
 assert.throws(()=>mergeLiveCatalog([],response([good,good])),/Duplicate/);
});
test('stored favorites and comparisons preserve valid custom IDs during partial catalog and reject garbage',async()=>{
 const {preservedSelection}=await import('../catalog.js'),known=[{id:'optiwindows'}];
 const raw=['custom-existing','optiwindows','custom-existing','gta-custom-extra','../../bad','custom-','unknown'];
 assert.deepEqual(preservedSelection(raw,known,3),['custom-existing','optiwindows','gta-custom-extra']);
 assert.deepEqual(preservedSelection(raw,known,2),['custom-existing','optiwindows']);
 assert.deepEqual(preservedSelection({},known),[]);
});
