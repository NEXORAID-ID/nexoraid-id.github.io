// Candidate data layer; do not expose production endpoints until catalog, cart,
// invoice, outbox, display, and migration gates have been integrated.
import {services} from '../../services-data.js';
const idPattern=/^(?:custom|gta-custom)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validId=id=>typeof id==='string'&&id.length>=8&&id.length<=100&&idPattern.test(id)&&!services.some(s=>s.id===id);
const txt=(x,min,max)=>typeof x==='string'&&x.trim().length>=min&&x.trim().length<=max?x.trim():null;
const res=(status,body)=>({status,body});
export function validateProduct(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['service_id','name','category','description','kind','unit_amount'].includes(k)))return null;
 const name=txt(input.name,2,120),description=txt(input.description,2,2000);
 if(!validId(input.service_id)||!name||!description||!['gaming','software','mobile','accounts'].includes(input.category)||!['joki','other'].includes(input.kind)||!(input.unit_amount===null||Number.isSafeInteger(input.unit_amount)&&input.unit_amount>=1&&input.unit_amount<=999999499))return null;
 if(input.kind==='joki'?(input.category!=='gaming'||!input.service_id.startsWith('gta-custom-')):!input.service_id.startsWith('custom-'))return null;
 return {...input,name,description};
}
export async function mutateProduct(db,user,action,input,stamp){
 if(user?.role!=='owner')return res(403,{error:'Khusus Owner.'});
 if(!Number.isSafeInteger(stamp)||stamp<1||!['create','edit','archive','publish','restore'].includes(action)||!input||typeof input!=='object'||Array.isArray(input))return res(400,{error:'Permintaan produk tidak valid.'});
 let statement,id=input.service_id;
 if(action==='create'){
  const v=validateProduct(input);if(!v)return res(400,{error:'Data produk tidak valid.'});
  statement=db.prepare("INSERT INTO catalog_product_registry(service_id,name,category,description,kind,unit_amount,state,revision,actor_id,created_at,updated_at) VALUES(?,?,?,?,?,?,'draft',1,?,?,?) ON CONFLICT(service_id) DO NOTHING").bind(id,v.name,v.category,v.description,v.kind,v.unit_amount,user.id,stamp,stamp);
 }else{
  const rev=input.expected_revision;
  if(!validId(id)||!Number.isSafeInteger(rev)||rev<1)return res(400,{error:'SKU atau revisi tidak valid.'});
  if(action==='edit'){
   const {expected_revision,...raw}=input,v=validateProduct(raw);if(!v)return res(400,{error:'Data produk tidak valid.'});
   statement=db.prepare("UPDATE catalog_product_registry SET name=?,category=?,description=?,unit_amount=?,revision=revision+1,actor_id=?,updated_at=? WHERE service_id=? AND revision=? AND kind=? AND state<>'archived'").bind(v.name,v.category,v.description,v.unit_amount,user.id,stamp,id,rev,v.kind);
  }else{
   if(Object.keys(input).some(k=>!['service_id','expected_revision'].includes(k)))return res(400,{error:'Permintaan produk tidak valid.'});
   const [from,to]=action==='publish'?['draft','active']:action==='restore'?['archived','draft']:[null,'archived'];
   statement=db.prepare("UPDATE catalog_product_registry SET state=?,revision=revision+1,actor_id=?,updated_at=? WHERE service_id=? AND revision=? AND (? IS NULL AND state<>'archived' OR state=?)").bind(to,user.id,stamp,id,rev,from,from);
  }
 }
 const [result]=await db.batch([statement,db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,?,? WHERE changes()=1").bind(user.id,'catalog:product:'+action,id,stamp)]);
 return result.meta.changes===1?res(200,{ok:true,service_id:id,revision:action==='create'?1:input.expected_revision+1}):res(409,{error:'SKU sudah digunakan, status atau revisi telah berubah.'});
}
export async function ownerProducts(db,user){
 if(user?.role!=='owner')return res(403,{error:'Khusus Owner.'});
 return res(200,{items:(await db.prepare('SELECT service_id,name,category,description,kind,unit_amount,state,revision,created_at,updated_at FROM catalog_product_registry ORDER BY updated_at DESC,service_id LIMIT 100').all()).results});
}
