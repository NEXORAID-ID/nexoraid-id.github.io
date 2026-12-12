import {sellerProgramEnabled,sellerProgramReady,sellerProgramStatus,sellerProgramTarget,sellerEffectiveRoleSql,sellerActiveSql} from './seller-program.mjs';
import {sellerRatesEnabled,sellerRatesReady,resolveSellerRate} from './seller-rates.mjs';
import {guildMembership,explicitOwner} from './membership.mjs';
import {json,err} from './seller-program-response.mjs';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const id=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
export function validAttribution(b){
 return b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).every(k=>['order_id','seller_id','reference','confirmed'].includes(k))&&uuid(b.order_id)&&id(b.seller_id)&&typeof b.reference==='string'&&b.reference.trim().length>=4&&b.reference.trim().length<=120&&b.confirmed===true?{...b,reference:b.reference.trim()}:null;
}
export const sellerAttributionEnabled=env=>env.SELLER_ATTRIBUTION_CANDIDATE_ENABLED==='true'&&sellerProgramEnabled(env)&&sellerRatesEnabled(env);
export async function sellerAttributionReady(db){try{const [program,rates,guards]=await Promise.all([sellerProgramReady(db),sellerRatesReady(db),db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE (type='table' AND name='seller_sale_attributions') OR (type='index' AND name='seller_attribution_by_seller') OR (type='trigger' AND name IN ('seller_attribution_no_update','seller_attribution_no_delete','seller_attribution_insert_guard'))").first()]);return program&&rates&&guards?.n===5;}catch{return false;}}
// Historical ownership is independent of current program authority; no mutation is granted.
export async function sellerHistoryAccess(db,user){return Boolean(user?.id&&await db.prepare("SELECT 1 AS present FROM seller_sale_attributions WHERE seller_id=? LIMIT 1").bind(user.id).first());}
const eligibleOrder="o.status IN ('requested','claimed','confirmed') AND f.kind='other' AND f.state='quoted' AND c.base_amount=o.estimate AND c.base_amount BETWEEN 1 AND 999999999 AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout') AND NOT EXISTS(SELECT 1 FROM order_receipts r WHERE r.order_id=o.id) AND NOT EXISTS(SELECT 1 FROM payment_claims r WHERE r.order_id=o.id) AND NOT EXISTS(SELECT 1 FROM order_refunds r WHERE r.order_id=o.id) AND NOT EXISTS(SELECT 1 FROM completed_refunds r WHERE r.order_id=o.id) AND NOT EXISTS(SELECT 1 FROM receipt_refunds r WHERE r.order_id=o.id)";
const eligibleJoin=' FROM orders o JOIN order_finance f ON f.order_id=o.id JOIN checkout_charge_components c ON c.order_id=o.id ';
// Overpayment is a cash correction, not a refund of the principal. Read-only
// projections share this predicate; historical views and payout write guards stay intact.
export const principalRefundSQL=a=>"(EXISTS(SELECT 1 FROM order_refunds x WHERE x.order_id="+a+".order_id) OR EXISTS(SELECT 1 FROM completed_refunds x WHERE x.order_id="+a+".order_id) OR EXISTS(SELECT 1 FROM receipt_refunds x WHERE x.order_id="+a+".order_id AND x.kind='partial_cancel'))";
export const excessReturnedSQL=a=>"COALESCE((SELECT SUM(x.amount) FROM receipt_refunds x WHERE x.order_id="+a+".order_id AND x.kind='overpayment'),0)";

export async function sellerAttributions({p,m,url,user,env,readBody,r,verify=id=>guildMembership(env,id,env.DISCORD_MEMBERSHIP_FETCH||fetch),time=Math.floor(Date.now()/1000)}){
 const own=p==='/api/seller/attributions',admin=p==='/api/team/seller-attributions';
 if(!own&&!admin)return null;
 if(admin&&user.role!=='owner')return err('Khusus Owner.',403);
 if(own&&m!=='GET'||admin&&m!=='POST')return err('Metode tidak diizinkan.',405);
 const db=env.DB;if(!sellerAttributionEnabled(env)||!await sellerAttributionReady(db))return err('Atribusi Seller belum diaktifkan.',503);
 if(own){
  const active=Boolean(await sellerProgramStatus(db,user,env,verify));if(!active&&!await sellerHistoryAccess(db,user))return err('Hak Seller belum terverifikasi.',403);
  const before=url.searchParams.get('before')||'';if(url.searchParams.getAll('before').length>1||before&&!uuid(before))return err('Cursor tidak valid.',400);
  const rows=(await db.prepare("SELECT a.order_id,a.service_id,a.base_amount,a.rate_bps,a.rate_revision,a.created_at,o.status,f.state AS payment_state,"+principalRefundSQL('a')+" AS refund_review,("+excessReturnedSQL('a')+">0) AS overpayment_corrected FROM seller_sale_attributions a JOIN orders o ON o.id=a.order_id JOIN order_finance f ON f.order_id=o.id WHERE a.seller_id=? AND (?='' OR EXISTS(SELECT 1 FROM seller_sale_attributions b WHERE b.seller_id=a.seller_id AND b.order_id=? AND (a.created_at<b.created_at OR (a.created_at=b.created_at AND a.order_id>b.order_id)))) ORDER BY a.created_at DESC,a.order_id LIMIT 51").bind(user.id,before,before).all()).results;
  const items=rows.slice(0,50);return json({items,next:rows.length>50?items.at(-1).order_id:null,earnings_enabled:false,attribution_only:true,read_only:!active});
 }
 const b=validAttribution(await readBody(r));if(!b||explicitOwner(b.seller_id,env))return err('Order, Seller, referensi dan konfirmasi wajib.',400);
 const seller=await sellerProgramTarget(db,b.seller_id);
 const access=seller&&await sellerProgramStatus(db,seller,env,verify);
 if(!access)return err('Seller belum terverifikasi.',409);
 const order=await db.prepare('SELECT o.service_id,o.customer_id,c.base_amount'+eligibleJoin+'WHERE o.id=? AND '+eligibleOrder).bind(b.order_id).first();
 if(!order||order.customer_id===b.seller_id)return err('Order belum memenuhi syarat atribusi.',409);
 const rate=await resolveSellerRate(db,order.service_id);
 if(!rate)return err('SKU bukan produk/jasa non-joki yang memenuhi syarat.',409);
 // Recheck order, Seller capability and rate revision in the same write.
 const customGuard=order.service_id.startsWith('custom-')?" AND EXISTS(SELECT 1 FROM catalog_product_registry p WHERE p.service_id=o.service_id AND p.kind='other' AND p.state='active')":'';
 const stmt=db.prepare("INSERT INTO seller_sale_attributions(order_id,seller_id,service_id,base_amount,rate_bps,rate_revision,program_revision,actor_id,reference,created_at) SELECT o.id,?,o.service_id,c.base_amount,?,?,?,?,?,?"+eligibleJoin+"WHERE o.id=? AND o.service_id=? AND o.customer_id<>? AND c.base_amount=? AND "+eligibleOrder+customGuard+" AND COALESCE((SELECT MAX(id) FROM seller_rate_versions WHERE service_id=o.service_id),0)=? AND EXISTS(SELECT 1 FROM users u WHERE u.id=? AND ("+sellerEffectiveRoleSql+")=? AND u.role=? AND NOT EXISTS(SELECT 1 FROM account_suspensions s WHERE s.user_id=u.id) AND COALESCE((SELECT MAX(id) FROM seller_program_versions WHERE user_id=u.id),0)=? AND ("+sellerActiveSql+")=1) ON CONFLICT(order_id) DO NOTHING").bind(b.seller_id,rate.rate_bps,rate.revision,access.revision,user.id,b.reference,time,b.order_id,order.service_id,b.seller_id,order.base_amount,rate.revision,b.seller_id,seller.role,access.base_role,access.revision);
 try{
  const rows=await db.batch([stmt,db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'seller:attribution_created',?,? WHERE changes()=1").bind(user.id,b.order_id,time)]);
  return rows[0].meta.changes?json({ok:true,earnings_enabled:false}):err('Order, rate atau hak Seller sudah berubah, atau atribusi sudah tercatat.',409);
 }catch(e){if(String(e.message).includes('seller_attribution_not_eligible'))return err('Atribusi tidak memenuhi validasi database.',409);throw e;}
}
