import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdir,readFile} from 'node:fs/promises';
import {classifiedInventory} from '../v4/scripts/fresh-start-inventory.mjs';

test('fresh start inventory supports exact schema 24 and 25 without hiding missing or unknown tables',async()=>{
 const dir=new URL('../v4/migrations/',import.meta.url);
 const local=(await readdir(dir)).filter(x=>x.endsWith('.sql')).sort();
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('PRAGMA foreign_keys=ON');
  const found=()=>db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(x=>x.name);
  const before=local.slice(0,-1);
  for(const name of before)db.exec(await readFile(new URL(name,dir),'utf8'));
  const names24=found();
  const prior=classifiedInventory(local,before,names24);
  assert.deepEqual(prior.pending,['0025_direct_checkout.sql']);
  assert.equal(prior.tables.includes('checkout_fee_charges'),false);
  assert.throws(()=>classifiedInventory(local,before,names24.filter(x=>x!=='orders')),/Unclassified/);
  assert.throws(()=>classifiedInventory(local,before,[...names24,'unexpected']),/Unclassified/);
  assert.throws(()=>classifiedInventory(local,before.slice(0,-1),names24),/Unsupported/);
  assert.throws(()=>classifiedInventory(local,[...before,'0025_customer_cart_drafts.sql'],names24),/diverged/);
  db.exec(await readFile(new URL(local.at(-1),dir),'utf8'));
  const names25=found();
  assert.deepEqual(classifiedInventory(local,local,names25).pending,[]);
  assert.throws(()=>classifiedInventory(local,local,names24),/Unclassified/);
  assert.throws(()=>classifiedInventory(local,before,names25),/Unclassified/);
 }finally{db.close();}
});
