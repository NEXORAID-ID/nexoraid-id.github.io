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
const customId=id=>typeof id==='string'&&id.length<=100&&/^custom-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
async function registryPresent(db){return (await db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name='catalog_product_registry'").first())?.n===1;}
export async function sellerSkuEligible(db,id){if(eligible.has(id))return true;if(!customId(id)||!await registryPresent(db))return false;return Boolean(await db.prepare("SELECT 1 FROM catalog_product_registry WHERE service_id=? AND kind='other' AND state='active'").bind(id).first());}
const rateOk=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000;
export function validateSellerRate(b,allowCustom=false){
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['service_id','rate_bps','expected_revision','reference','confirmed'].includes(k))||!(eligible.has(b.service_id)||allowCustom&&customId(b.service_id))||!rateOk(b.rate_bps)||!Number.isSafeInteger(b.expected_revision)||b.expected_revision<0||typeof b.reference!=='string'||b.reference.trim().length<4||b.reference.trim().length>120||b.confirmed!==true)return null;
 return {service_id:b.service_id,rate_bps:b.rate_bps,expected_revision:b.expected_revision,reference:b.reference.trim()};
}
export async function resolveSellerRate(db,id){
 if(!await sellerSkuEligible(db,id))return null;
 const row=await db.prepare('SELECT id,rate_bps FROM seller_rate_versions WHERE service_id=? ORDER BY id DESC LIMIT 1').bind(id).first();
 if(row&&(!rateOk(row.rate_bps)||!Number.isSafeInteger(row.id)||row.id<1))throw Error('Invalid stored seller rate');
 return {rate_bps:row?.rate_bps??SELLER_DEFAULT_RATE_BPS,revision:row?.id??0};
}
export async function ownerSellerRates(db){
 const rows=(await db.prepare('SELECT v.id,v.service_id,v.rate_bps,v.reference,v.created_at FROM seller_rate_versions v WHERE v.id=(SELECT MAX(x.id) FROM seller_rate_versions x WHERE x.service_id=v.service_id) ORDER BY v.service_id').all()).results;
 const custom=await registryPresent(db)?(await db.prepare("SELECT service_id FROM catalog_product_registry WHERE kind='other' AND state='active' ORDER BY service_id").all()).results.map(x=>x.service_id).filter(customId):[];
 const ids=new Set([...eligible,...custom]);return {default_rate_bps:SELLER_DEFAULT_RATE_BPS,eligible:[...ids],items:rows.filter(x=>ids.has(x.service_id))};
}
export function sellerRateStatement(db,b,actor,t){
 return db.prepare('INSERT INTO seller_rate_versions(service_id,rate_bps,actor_id,reference,created_at) SELECT ?,?,?,?,? WHERE COALESCE((SELECT MAX(id) FROM seller_rate_versions WHERE service_id=?),0)=?'+(customId(b.service_id)?" AND EXISTS(SELECT 1 FROM catalog_product_registry WHERE service_id=? AND kind='other' AND state='active')":'')).bind(b.service_id,b.rate_bps,actor,b.reference,t,b.service_id,b.expected_revision,...(customId(b.service_id)?[b.service_id]:[]));
}
