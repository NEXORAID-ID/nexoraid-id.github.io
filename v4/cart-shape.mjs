// Validate historical cart identity independently of the current catalogue.
export function canonicalCartItems(items,{allowEmpty=false}={}){
 if(!Array.isArray(items)||(!allowEmpty&&!items.length)||items.length>5)return null;
 const seen=new Set(),out=[];
 for(const x of items){
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==2||!Object.hasOwn(x,'service_id')||!Object.hasOwn(x,'quantity')||typeof x.service_id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(x.service_id)||seen.has(x.service_id)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>99)return null;
  seen.add(x.service_id);out.push({service_id:x.service_id,quantity:x.quantity});
 }
 return out.sort((a,b)=>a.service_id.localeCompare(b.service_id));
}
export function matchesCartSnapshot(rows,signature){
 if(!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=='string'||!r.id.trim())||new Set(rows.map(r=>r.id)).size!==rows.length)return false;
 const items=canonicalCartItems(rows.map(({service_id,quantity})=>({service_id,quantity})));
 return items!==null&&JSON.stringify(items)===signature;
}
