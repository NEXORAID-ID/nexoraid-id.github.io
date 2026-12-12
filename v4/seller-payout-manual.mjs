import {sellerHistoryAccess} from './seller-attribution.mjs';
import {sellerLedgerEnabled,sellerLedgerReady} from './seller-ledger.mjs';
import {sellerProgramStatus} from './seller-program.mjs';
import {guildMembership} from './membership.mjs';
import {json,err} from './seller-program-response.mjs';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const validId=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
// Flag intentionally absent from deployment configuration until release approval.
export const sellerManualPayoutEnabled=env=>env.SELLER_MANUAL_PAYOUT_ENABLED==='true'&&env.SELLER_TRANSFER_SIMULATION_ENABLED!=='true'&&sellerLedgerEnabled(env);
export async function sellerManualPayoutReady(db){try{const [ledger,guards,cash,simulation]=await Promise.all([sellerLedgerReady(db),db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE (type='table' AND name='seller_payout_receipts') OR (type='view' AND name IN ('seller_manual_payout_ready','seller_manual_payout_history')) OR (type='trigger' AND name IN ('seller_manual_payout_guard','seller_manual_payout_no_update','seller_manual_payout_no_delete','seller_manual_payout_consume','seller_payout_consumed_guard'))").first(),db.prepare("SELECT sql FROM sqlite_master WHERE type='view' AND name='cash_movements'").first(),db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name IN ('seller_payout_transfers','seller_payout_transfer_ready','seller_payout_transfer_consume')").first()]);return ledger&&guards?.n===8&&typeof cash?.sql==='string'&&cash.sql.includes('seller_payout_receipts')&&simulation?.n===0;}catch{return false;}}
export async function sellerManualPayout({p,m,url,user,env,readBody,r,verify=id=>guildMembership(env,id,env.DISCORD_MEMBERSHIP_FETCH||fetch),time=Math.floor(Date.now()/1000)}){
 const own=p==='/api/seller/payout-receipts',admin=p==='/api/team/seller-payout-receipts';
 if(!own&&!admin)return null;
 if(admin&&user.role!=='owner')return err('Khusus Owner.',403);
 if(own&&m!=='GET'||admin&&!['GET','POST'].includes(m))return err('Metode tidak diizinkan.',405);
 const db=env.DB;if(!sellerManualPayoutEnabled(env)||!await sellerManualPayoutReady(db))return err('Pencatatan payout manual belum tersedia.',503);
 if(own&&!await sellerProgramStatus(db,user,env,verify)&&!await sellerHistoryAccess(db,user))return err('Hak Seller belum terverifikasi.',403);
 if(m==='GET'){
  const id=own?user.id:url.searchParams.get('seller_id');if(!validId(id)||!own&&url.searchParams.getAll('seller_id').length!==1)return err('Seller tidak valid.',400);
  const after=url.searchParams.get('after')||'';if(url.searchParams.getAll('after').length>1||after&&!uuid(after))return err('Cursor tidak valid.',400);
  const row=await db.prepare("WITH summary AS (SELECT COALESCE(SUM(amount),0) AS recorded_paid,COALESCE(SUM(overpaid_amount),0) AS reconciliation_exposure,COUNT(CASE WHEN reconciliation_required=1 THEN 1 END) AS reconciliation_count FROM seller_manual_payout_history WHERE seller_id=?), page AS (SELECT intent_id,order_id,amount,transferred_at,recorded_at,reconciliation_required,overpaid_amount FROM seller_manual_payout_history h WHERE h.seller_id=? AND (?='' OR EXISTS(SELECT 1 FROM seller_manual_payout_history b WHERE b.seller_id=h.seller_id AND b.intent_id=? AND (h.transferred_at<b.transferred_at OR (h.transferred_at=b.transferred_at AND h.intent_id>b.intent_id)))) ORDER BY h.transferred_at DESC,h.intent_id LIMIT 51) SELECT summary.*,(SELECT json_group_array(json_object('intent_id',intent_id,'order_id',order_id,'amount',amount,'transferred_at',transferred_at,'recorded_at',recorded_at,'reconciliation_required',reconciliation_required,'overpaid_amount',overpaid_amount)) FROM page) AS page_json FROM summary").bind(id,id,after,after).first();
  const {page_json,...summary}=row,items=JSON.parse(page_json);
  return json({summary,items:items.slice(0,50),next:items.length>50?items[49].intent_id:null,manual_attestation_only:true,bank_transfer_enabled:false});
 }
 const b=await readBody(r);
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['intent_id','amount','reference','transferred_at','confirmed_external_transfer'].includes(k))||!uuid(b.intent_id)||typeof b.reference!=='string'||b.reference.trim().length<4||b.reference.trim().length>80||!Number.isSafeInteger(b.amount)||b.amount<=0||b.amount>999999999||!Number.isSafeInteger(b.transferred_at)||b.transferred_at<0||b.transferred_at>time||b.confirmed_external_transfer!==true)return err('Konfirmasi transfer yang sudah dilakukan, nominal, waktu dan referensi wajib.');
 const ref=b.reference.trim();
 // Retry of exactly the already-recorded transfer is a read-only acknowledgment.
 // Never accept a different amount/reference/date for an immutable receipt.
 const existing=async()=>{const x=await db.prepare('SELECT amount,reference,transferred_at FROM seller_payout_receipts WHERE intent_id=?').bind(b.intent_id).first();return !x?null:x.amount===b.amount&&x.reference===ref&&x.transferred_at===b.transferred_at?json({ok:true,replayed:true,manual_attestation_only:true,bank_transfer_enabled:false}):err('Payout sudah tercatat dengan data berbeda.',409);};
 const previous=await existing();if(previous)return previous;
 try{
  const rows=await db.batch([
   db.prepare("INSERT INTO seller_payout_receipts(intent_id,amount,reference,actor_id,transferred_at,recorded_at) SELECT q.intent_id,q.amount,?,?,?,? FROM seller_manual_payout_ready q WHERE q.intent_id=? AND q.amount=? AND ?>=q.approved_at AND ?>COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) AND NOT EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=?) ON CONFLICT(intent_id) DO NOTHING").bind(ref,user.id,b.transferred_at,time,b.intent_id,b.amount,b.transferred_at,b.transferred_at,ref),
   db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'seller:payout_external_recorded',?,? WHERE changes()=1").bind(user.id,b.intent_id,time)
  ]);
  return rows[0].meta.changes?json({ok:true,manual_attestation_only:true,bank_transfer_enabled:false}):(await existing())??err('Reservasi, referensi atau periode kas tidak memenuhi syarat.',409);
 }catch(e){if(/seller_manual_payout_not_eligible|cash_period_closed|cash_reference_conflict|UNIQUE constraint/.test(String(e.message)))return err('Pencatatan payout tidak memenuhi syarat.',409);throw e;}
}
