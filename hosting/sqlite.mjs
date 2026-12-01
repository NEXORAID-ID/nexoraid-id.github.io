import {DatabaseSync} from 'node:sqlite';
import {existsSync} from 'node:fs';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
export function openDatabase(file,{allowFresh=false,migrations=new URL('../v4/migrations/',import.meta.url)}={}){
 if(!existsSync(file)&&!allowFresh)throw Error('Database missing; import verified backup or explicitly authorize fresh start');
 const sql=new DatabaseSync(file);
 try{
 sql.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
 const names=readdirSync(migrations).filter(x=>/^\d{4}_[a-z0-9_]+\.sql$/.test(x)).sort();
 if(!names.length||names.some((n,i)=>Number(n.slice(0,4))!==i+1))throw Error('Invalid migration sequence');
 const tables=sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
 if(!tables.some(x=>x.name==='d1_migrations')){
  if(tables.length||!allowFresh)throw Error('Unrecognized database; refusing to initialize');
  sql.exec('CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)');
 }
 const applied=sql.prepare('SELECT name FROM d1_migrations ORDER BY name').all().map(x=>x.name);
 if(applied.some((n,i)=>n!==names[i]))throw Error('Divergent migration history');
 // Existing databases must be upgraded offline by the verified import procedure.
 if(applied.length!==names.length&&!allowFresh)throw Error('Pending migrations; offline upgrade required');
 for(const name of names.slice(applied.length)){
  sql.exec('BEGIN IMMEDIATE');try{sql.exec(readFileSync(new URL(name,migrations),'utf8'));sql.prepare('INSERT INTO d1_migrations(name) VALUES(?)').run(name);sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}
 }
 const owned=new WeakSet();
 function statement(query,args=[]){
  const exec=(mode)=>{
   const stmt=sql.prepare(query);
   const values=args.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v);
   if(mode==='first')return stmt.get(...values)??null;
   if(mode==='all')return {success:true,results:stmt.all(...values)};
   const r=stmt.run(...values);
   return {success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};
  };
  const wrapper={bind:(...values)=>statement(query,values),first:async(column)=>{
   const row=exec('first');return column===undefined?row:row?.[column]??null;
  },all:async()=>exec('all'),run:async()=>exec('run'),_run:()=>exec('run')};
  owned.add(wrapper);return wrapper;
 }
 return {sql,db:{prepare:query=>statement(query),async batch(stmts){
   if(!Array.isArray(stmts)||!stmts.every(s=>owned.has(s)))throw Error('Invalid batch');
   sql.exec('BEGIN IMMEDIATE');
   try{const result=stmts.map(s=>s._run());sql.exec('COMMIT');return result;}
   catch(e){sql.exec('ROLLBACK');throw e;}
 }},close:()=>sql.close()};
 }catch(e){sql.close();throw e;}
}
