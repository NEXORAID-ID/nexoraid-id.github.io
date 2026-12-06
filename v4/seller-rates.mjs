import {services} from '../services-data.js';
import {catalogParentId} from '../catalog.js';
import {SELLER_DEFAULT_RATE_BPS} from './seller-commission-candidate.mjs';
// Same GTA prefix as direct invoice classification; Join Seller is separately priced.
// No earning is authorized by an eligible rate alone.
const parents=new Set(services.map(catalogParentId).filter(Boolean));
const eligible=new Set(services.filter(s=>s.orderable!==false&&!parents.has(s.id)&&!s.id.startsWith('gta-')&&s.id!=='seller').map(s=>s.id));
export const sellerRatesEnabled=env=>env.SELLER_RATE_CANDIDATE_ENABLED==='true';
export async function sellerRatesReady(db){
 try{const row=await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE (type='table' AND name='seller_rate_versions') OR (type='index' AND name='seller_rate_latest') OR (type='trigger' AND name IN ('seller_rate_no_update','seller_rate_no_delete'))").first();return row?.n===4;}catch{return false;}
}
const rateOk=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000;
export function validateSellerRate(b){
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['service_id','rate_bps','expected_revision','reference','confirmed'].includes(k))||!eligible.has(b.service_id)||!rateOk(b.rate_bps)||!Number.isSafeInteger(b.expected_revision)||b.expected_revision<0||typeof b.reference!=='string'||b.reference.trim().length<4||b.reference.trim().length>120||b.confirmed!==true)return null;
 return {service_id:b.service_id,rate_bps:b.rate_bps,expected_revision:b.expected_revision,reference:b.reference.trim()};
}
export async function resolveSellerRate(db,id){
 if(!eligible.has(id))return null;
 const row=await db.prepare('SELECT id,rate_bps FROM seller_rate_versions WHERE service_id=? ORDER BY id DESC LIMIT 1').bind(id).first();
 if(row&&(!rateOk(row.rate_bps)||!Number.isSafeInteger(row.id)||row.id<1))throw Error('Invalid stored seller rate');
 return {rate_bps:row?.rate_bps??SELLER_DEFAULT_RATE_BPS,revision:row?.id??0};
}
export async function ownerSellerRates(db){
 const rows=(await db.prepare('SELECT v.id,v.service_id,v.rate_bps,v.reference,v.created_at FROM seller_rate_versions v WHERE v.id=(SELECT MAX(x.id) FROM seller_rate_versions x WHERE x.service_id=v.service_id) ORDER BY v.service_id').all()).results;
 return {default_rate_bps:SELLER_DEFAULT_RATE_BPS,eligible:[...eligible],items:rows.filter(x=>eligible.has(x.service_id))};
}
export function sellerRateStatement(db,b,actor,t){
 return db.prepare('INSERT INTO seller_rate_versions(service_id,rate_bps,actor_id,reference,created_at) SELECT ?,?,?,?,? WHERE COALESCE((SELECT MAX(id) FROM seller_rate_versions WHERE service_id=?),0)=?').bind(b.service_id,b.rate_bps,actor,b.reference,t,b.service_id,b.expected_revision);
}
