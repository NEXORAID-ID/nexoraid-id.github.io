import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

test('candidate protects historical settlement without blocking new records',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(`CREATE TABLE order_settlements(order_id TEXT PRIMARY KEY,worker_id TEXT,gross INTEGER,worker_share INTEGER,owner_share INTEGER);
   INSERT INTO order_settlements VALUES('a','w',100500,40000,60500);`);
  db.exec(readFileSync(new URL('../v4/candidates/commission-ledger-guards.sql',import.meta.url),'utf8'));
  assert.throws(()=>db.exec('UPDATE order_settlements SET worker_share=60000,owner_share=40500'),/settlement_immutable/);
  assert.throws(()=>db.exec('DELETE FROM order_settlements'),/settlement_immutable/);
  assert.deepEqual({...db.prepare('SELECT * FROM order_settlements WHERE order_id=?').get('a')},{order_id:'a',worker_id:'w',gross:100500,worker_share:40000,owner_share:60500});
  db.exec("INSERT INTO order_settlements VALUES('b','v',100001,60000,40001)");
  assert.equal(db.prepare('SELECT COUNT(*) n FROM order_settlements').get().n,2);
  assert.throws(()=>db.exec("INSERT INTO order_settlements VALUES('b','v',100001,60000,40001)"),/UNIQUE constraint/);
 }finally{db.close();}
});
