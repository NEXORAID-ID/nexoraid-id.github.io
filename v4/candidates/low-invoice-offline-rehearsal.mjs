// Offline SQLite rehearsal ONLY. Never execute against a remote D1 database.
 // D1 does not support disabling foreign keys; a separately verified D1 migration is required.
const quote=x=>'"'+x.replaceAll('"','""')+'"';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Unexpected schema: '+a);return s.replace(a,b);};
export function rehearseLowInvoice(db){
 if(db.prepare('PRAGMA database_list').all().some(x=>x.file!==''))throw Error('In-memory rehearsal required');
 const objects=db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
 const table=objects.find(x=>x.type==='table'&&x.name==='order_finance');
 if(!table)throw Error('Missing finance schema');
 const create=one(one(table.sql,"CHECK(kind<>'other' OR amount>=10000),",""),"CREATE TABLE order_finance","CREATE TABLE order_finance_candidate");
 const views=objects.filter(x=>x.type==='view'),triggers=objects.filter(x=>x.type==='trigger'),indexes=objects.filter(x=>x.type==='index'&&x.tbl_name==='order_finance');
 const guards=new Set(['checkout_charge_invoice_guard','checkout_charge_invoice_update_guard']);
 if(triggers.filter(x=>guards.has(x.name)).length!==2)throw Error('Unexpected checkout guards');
 const newTriggers=triggers.map(x=>guards.has(x.name)?one(x.sql,"CASE WHEN NEW.kind='other' THEN 10000 ELSE 1 END","1"):x.sql);
 const cols=db.prepare('PRAGMA table_info(order_finance)').all().map(x=>quote(x.name)).join(',');
 const snapshot=JSON.stringify(db.prepare('SELECT * FROM order_finance ORDER BY order_id').all());
 if(db.prepare('PRAGMA foreign_key_check').all().length)throw Error('Invalid original relationships');
 db.exec('PRAGMA foreign_keys=OFF;BEGIN');
 try{
  for(const t of triggers)db.exec('DROP TRIGGER '+quote(t.name));
  for(const v of views.slice().reverse())db.exec('DROP VIEW '+quote(v.name));
  db.exec(create);
  db.exec('INSERT INTO order_finance_candidate('+cols+') SELECT '+cols+' FROM order_finance');
  db.exec('DROP TABLE order_finance;ALTER TABLE order_finance_candidate RENAME TO order_finance');
  for(const i of indexes)db.exec(i.sql);
  for(const v of views)db.exec(v.sql);
  for(const t of newTriggers)db.exec(t);
  if(JSON.stringify(db.prepare('SELECT * FROM order_finance ORDER BY order_id').all())!==snapshot)throw Error('Finance copy changed');
  if(db.prepare('PRAGMA foreign_key_check').all().length)throw Error('Relationship changed');
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}finally{db.exec('PRAGMA foreign_keys=ON');}
}
