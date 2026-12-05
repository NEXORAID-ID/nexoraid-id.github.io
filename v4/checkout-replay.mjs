// Match persisted checkout rows against the canonical request before returning
// a receipt. A corrupt group must never acknowledge another SKU or quantity.
export function checkoutRowsMatch(items, rows) {
 if(!Array.isArray(items)||!Array.isArray(rows)||!items.length||items.length!==rows.length)return false;
 const expected=new Map(),ids=new Set();
 for(const item of items){
  if(typeof item?.service_id!=='string'||!item.service_id||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>99||expected.has(item.service_id))return false;
  expected.set(item.service_id,item.quantity);
 }
 for(const row of rows){
  if(typeof row?.id!=='string'||!row.id.trim()||ids.has(row.id)||!expected.has(row.service_id)||expected.get(row.service_id)!==row.quantity)return false;
  ids.add(row.id);expected.delete(row.service_id);
 }
 return expected.size===0;
}
