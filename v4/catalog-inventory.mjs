import {services} from '../services-data.js';
import {catalogParentId} from '../catalog.js';
const rentalIds=new Set(['cherax-rental-standard','cherax-rental-premium']);
const parentIds=new Set(services.map(catalogParentId).filter(Boolean));
const finiteSkuIds=new Set(services.filter(s=>s.orderable!==false&&!parentIds.has(s.id)&&!rentalIds.has(s.id)).map(s=>s.id));
export const inventoryEnabled=env=>env.CATALOG_INVENTORY_ENABLED==='true';
export const inventorySkuIds=(custom=[])=>[...finiteSkuIds,...custom.filter(s=>s.id.startsWith('custom-')).map(s=>s.id)];
// Explicit local candidate flag; production configuration does not set this variable.
export async function inventoryReady(db){
 try{const row=await db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE (type='table' AND name='catalog_inventory') OR (type='view' AND name='catalog_inventory_availability') OR (type='trigger' AND name IN ('catalog_inventory_insert_guard','catalog_inventory_update_guard','catalog_inventory_no_delete','catalog_inventory_order_guard','catalog_inventory_order_identity_guard','catalog_inventory_terminal_guard','catalog_inventory_consume'))").first();return row?.n===9;}catch{return false;}
}
const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000;
export function validateInventoryInput(b,eligible=finiteSkuIds){
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['service_id','on_hand','expected_on_hand','expected_revision','reference','confirmed'].includes(k))||!eligible.has(b.service_id)||!amount(b.on_hand)||!(b.expected_on_hand===null||amount(b.expected_on_hand))||!(Number.isSafeInteger(b.expected_revision)&&b.expected_revision>=0)||b.expected_on_hand===null&&b.expected_revision!==0||typeof b.reference!=='string'||b.reference.trim().length<4||b.reference.trim().length>120||b.confirmed!==true)return null;
 return {service_id:b.service_id,on_hand:b.on_hand,expected_on_hand:b.expected_on_hand,expected_revision:b.expected_revision,reference:b.reference.trim()};
}
export async function inventoryAvailability(db){
 const rows=(await db.prepare('SELECT service_id,available FROM catalog_inventory_availability ORDER BY service_id').all()).results;
 return new Map(rows.map(x=>[x.service_id,x.available>0?'available':'sold_out']));
}
export async function ownerInventory(db){
 return (await db.prepare('SELECT v.service_id,v.on_hand,v.reserved,v.available,i.reference,i.updated_at,COALESCE((SELECT MAX(a.id) FROM audit_events a WHERE a.target_id=v.service_id AND a.action='catalog:inventory'),0) AS revision FROM catalog_inventory_availability v JOIN catalog_inventory i ON i.service_id=v.service_id ORDER BY v.service_id').all()).results;
}
export const INVENTORY_UPSERT="INSERT INTO catalog_inventory(service_id,on_hand,reference,actor_id,updated_at) SELECT ?,?,?,?,? WHERE ((? IS NULL AND NOT EXISTS(SELECT 1 FROM catalog_inventory WHERE service_id=?)) OR EXISTS(SELECT 1 FROM catalog_inventory WHERE service_id=? AND on_hand=?)) AND COALESCE((SELECT MAX(id) FROM audit_events WHERE target_id=? AND action='catalog:inventory'),0)=? ON CONFLICT(service_id) DO UPDATE SET on_hand=excluded.on_hand,reference=excluded.reference,actor_id=excluded.actor_id,updated_at=excluded.updated_at";
export function inventoryUpdateStatement(db,b,actor,t){
 return db.prepare(INVENTORY_UPSERT).bind(b.service_id,b.on_hand,b.reference,actor,t,b.expected_on_hand,b.service_id,b.service_id,b.expected_on_hand,b.service_id,b.expected_revision);
}
