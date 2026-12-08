// Candidate generator for an isolated, schema-30 fixture only.
// Unlike the older rehearsal this never disables FK enforcement.
// No active migration or production execution path is supplied.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const q=x=>'"'+x.replaceAll('"','""')+'"';
const exact=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Unexpected schema fragment: '+a);return s.replace(a,b);};
export function buildLowInvoiceD1Plan(db){
 if(db.prepare('PRAGMA database_list').all().some(x=>x.file!==''))throw Error('In-memory schema fixture required');
 if(db.prepare('PRAGMA foreign_keys').get().foreign_keys!==1)throw Error('Foreign keys must be enabled');
 const objects=db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
 const tables=objects.filter(x=>x.type==='table'), byName=new Map(tables.map(t=>[t.name,t]));
 const deps=new Map(tables.map(t=>[t.name,new Set(db.prepare('PRAGMA foreign_key_list('+q(t.name)+')').all().map(x=>x.table))]));
 const root='order_finance';
 if(!byName.has(root)||objects.some(x=>x.name.startsWith('__low_invoice_')))throw Error('Unexpected schema or staging collision');
 const rebuild=new Set([root]);
 for(let changed=true;changed;){changed=false;for(const [name,parents] of deps)if(!rebuild.has(name)&&[...parents].some(p=>rebuild.has(p))){rebuild.add(name);changed=true;}}
 // Children first on drop, parents first on recreate. Reject cycles rather than defer or cascade.
 const ordered=[];
 while(ordered.length<rebuild.size){
  const next=[...rebuild].filter(n=>!ordered.includes(n)&&[...deps.get(n)].every(p=>!rebuild.has(p)||ordered.includes(p))).sort();
  if(!next.length)throw Error('Cyclic finance dependency requires manual design');
  ordered.push(...next);
 }
 const guards=new Set(['checkout_charge_invoice_guard','checkout_charge_invoice_update_guard']);
 const triggers=objects.filter(x=>x.type==='trigger'), views=objects.filter(x=>x.type==='view');
 if(triggers.filter(t=>guards.has(t.name)).length!==2)throw Error('Missing checkout fee guard');
 const triggerSQL=triggers.map(t=>guards.has(t.name)?exact(t.sql,"CASE WHEN NEW.kind='other' THEN 10000 ELSE 1 END","1"):t.sql);
 const indexes=objects.filter(x=>x.type==='index'&&rebuild.has(x.tbl_name));
 const guard=q('__low_invoice_guard'), parts=['CREATE TABLE '+guard+' (ok INTEGER NOT NULL CHECK(ok=1))'];
 const copies=ordered.map((name,i)=>{
  const t=byName.get(name);
  if(/\bAUTOINCREMENT\b/i.test(t.sql))throw Error('Sequence preservation requires explicit design');
  const cols=db.prepare('PRAGMA table_xinfo('+q(name)+')').all();
  if(!cols.length||cols.some(c=>c.hidden!==0)||!cols.some(c=>c.pk>0))throw Error('Unsupported table shape: '+name);
  return {name,table:q(name),stage:q('__low_invoice_copy_'+i),cols:cols.map(c=>q(c.name)).join(','),create:name===root?exact(t.sql,"CHECK(kind<>'other' OR amount>=10000),",""):t.sql};
 });
 const parity=({table,stage,cols})=>'INSERT INTO '+guard+' SELECT CASE WHEN (SELECT COUNT(*) FROM '+table+')=(SELECT COUNT(*) FROM '+stage+') AND NOT EXISTS(SELECT '+cols+' FROM '+table+' EXCEPT SELECT '+cols+' FROM '+stage+') AND NOT EXISTS(SELECT '+cols+' FROM '+stage+' EXCEPT SELECT '+cols+' FROM '+table+') THEN 1 ELSE 0 END';
 for(const c of copies){parts.push('CREATE TABLE '+c.stage+' AS SELECT '+c.cols+' FROM '+c.table,parity(c));}
 for(const t of triggers)parts.push('DROP TRIGGER '+q(t.name));
 for(const v of views.slice().reverse())parts.push('DROP VIEW '+q(v.name));
 for(const c of copies.slice().reverse())parts.push('DROP TABLE '+c.table);
 for(const c of copies){parts.push(c.create,'INSERT INTO '+c.table+' ('+c.cols+') SELECT '+c.cols+' FROM '+c.stage,parity(c));}
 for(const i of indexes)parts.push(i.sql);
 for(const v of views)parts.push(v.sql);
 for(const sql of triggerSQL)parts.push(sql);
 for(const c of copies)parts.push('DROP TABLE '+c.stage);
 parts.push('DROP TABLE '+guard,"CREATE TABLE low_invoice_schema_v31 (version INTEGER PRIMARY KEY CHECK(version=31))","INSERT INTO low_invoice_schema_v31 VALUES(31)");
 return {tables:ordered,sql:parts.map(s=>s.trim().replace(/;$/,'')+';').join('\n')+'\n'};
}
export function schema30Fixture(){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 const dir=new URL('../migrations/',import.meta.url);const names=readdirSync(dir).filter(n=>/^\d{4}_.+\.sql$/.test(n)).sort();
 if(names.length!==30||names.at(-1)!=='0030_owner_catalog_operations.sql')throw Error('Expected exact schema 30; re-review before changing migration inventory');
 for(const n of names)db.exec(readFileSync(new URL(n,dir),'utf8'));
 return db;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv[2]!=='--emit-local-plan'||process.env.RUNNER_ENVIRONMENT!=='github-hosted'||process.env.D1_DATABASE_ID!=='00000000-0000-4000-8000-000000000001')throw Error('Only emit SQL for existing isolated CI fixture');
 const db=schema30Fixture();try{process.stdout.write(buildLowInvoiceD1Plan(db).sql);}finally{db.close();}
}
