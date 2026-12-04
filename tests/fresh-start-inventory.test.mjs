import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdir,readFile} from 'node:fs/promises';
import {classifiedInventory} from '../v4/scripts/fresh-start-inventory.mjs';
test('fresh start recognizes exact schema 24 through 28, rejecting unexpected or missing tables',async()=>{
 const dir=new URL('../v4/migrations/',import.meta.url);
 const local=(await readdir(dir)).filter(x=>x.endsWith('.sql')).sort();
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('PRAGMA foreign_keys=ON');
  const found=()=>db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(x=>x.name);
  const before=local.slice(0,-4);
  for(const name of before)db.exec(await readFile(new URL(name,dir),'utf8'));
  const names24=found();
  assert.deepEqual(classifiedInventory(local,before,names24).pending,['0025_direct_checkout.sql','0026_customer_cart_drafts.sql','0027_worker_handoffs.sql','0028_direct_payment_corrections.sql']);
  assert.throws(()=>classifiedInventory(local,before,names24.filter(x=>x!=='orders')),/Unclassified/);
  assert.throws(()=>classifiedInventory(local,before,[...names24,'unexpected']),/Unclassified/);
  assert.throws(()=>classifiedInventory(local,before.slice(0,-1),names24),/Unsupported/);
  assert.throws(()=>classifiedInventory(local,[...before,'0025_customer_cart_drafts.sql'],names24),/diverged/);
  db.exec(await readFile(new URL(local.at(-4),dir),'utf8'));
  const names25=found(),applied25=local.slice(0,-3);
  assert.deepEqual(classifiedInventory(local,applied25,names25).pending,['0026_customer_cart_drafts.sql','0027_worker_handoffs.sql','0028_direct_payment_corrections.sql']);
  assert.throws(()=>classifiedInventory(local,applied25,names24),/Unclassified/);
  db.exec(await readFile(new URL(local.at(-3),dir),'utf8'));
  const names26=found(),applied26=local.slice(0,-2);
  assert.deepEqual(classifiedInventory(local,applied26,names26).pending,['0027_worker_handoffs.sql','0028_direct_payment_corrections.sql']);
  db.exec(await readFile(new URL(local.at(-2),dir),'utf8'));
  const names27=found(),applied27=local.slice(0,-1);
  assert.deepEqual(classifiedInventory(local,applied27,names27).pending,['0028_direct_payment_corrections.sql']);
  db.exec(await readFile(new URL(local.at(-1),dir),'utf8'));
  const names28=found();
  assert.deepEqual(names28,names27);
  assert.deepEqual(classifiedInventory(local,local,names28).pending,[]);
  assert.throws(()=>classifiedInventory(local,local,names25),/Unclassified/);
  assert.throws(()=>classifiedInventory(local,applied25,names26),/Unclassified/);
 }finally{db.close();}
});
