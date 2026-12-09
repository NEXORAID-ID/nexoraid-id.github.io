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
