import {sellerLedgerEnabled,sellerLedgerReady} from './seller-ledger.mjs';
import {sellerProgramStatus} from './seller-program.mjs';
import {guildMembership} from './membership.mjs';
import {json,err} from './seller-program-response.mjs';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const validId=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
// Only reserved synthetic hostnames; no production domain or arbitrary staging URL.
export function sellerTransferEnabled(env){
 if(env.SELLER_TRANSFER_SIMULATION_ENABLED!=='true'||env.SELLER_MANUAL_PAYOUT_ENABLED==='true'||!sellerLedgerEnabled(env))return false;
 try{const u=new URL(env.PUBLIC_ORIGIN);return (u.protocol==='https:'||u.protocol==='http:')&&!u.username&&!u.password&&(u.hostname==='localhost'||u.hostname==='127.0.0.1'||u.hostname.endsWith('.example')||u.hostname.endsWith('.invalid'));}catch{return false;}
}
// This endpoint is explicitly for an isolated synthetic database. No bank integration.
export async function sellerTransferReady(db){try{return await sellerLedgerReady(db)&&(await db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE (type='table' AND name='seller_payout_transfers') OR (type='view' AND name IN ('seller_payout_transfer_ready','seller_payout_transfer_history')) OR (type='trigger' AND name IN ('seller_payout_transfer_guard','seller_payout_transfer_no_update','seller_payout_transfer_no_delete','seller_payout_transfer_consume','seller_payout_consumed_guard'))").first())?.n===8&&(await db.prepare("SELECT sql FROM sqlite_master WHERE type='view' AND name='cash_movements'").first())?.sql.includes('seller_payout_transfers')&&(await db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name IN ('seller_payout_receipts','seller_manual_payout_ready','seller_manual_payout_consume')").first())?.n===0;}catch{return false;}}
export async function sellerTransfer({p,m,url,user,env,readBody,r,verify=id=>guildMembership(env,id,env.DISCORD_MEMBERSHIP_FETCH||fetch),time=Math.floor(Date.now()/1000)}){
 const own=p==='/api/seller/transfer-simulation',admin=p==='/api/team/seller-transfer-simulation';
 if(!own&&!admin)return null;
 if(admin&&user.role!=='owner')return err('Khusus Owner.',403);
 if(own&&m!=='GET'||admin&&!['GET','POST'].includes(m))return err('Metode tidak diizinkan.',405);
 const db=env.DB;if(!sellerTransferEnabled(env)||!await sellerTransferReady(db))return err('Simulasi pencairan belum tersedia.',503);
 if(own&&!await sellerProgramStatus(db,user,env,verify))return err('Hak Seller belum terverifikasi.',403);
 if(m==='GET'){
  const id=own?user.id:url.searchParams.get('seller_id');if(!validId(id))return err('Seller tidak valid.',400);
  const after=url.searchParams.get('after')||'';if(after&&!uuid(after))return err('Cursor tidak valid.',400);
  const summary=await db.prepare("SELECT COALESCE(SUM(amount),0) AS simulated_paid,COALESCE(SUM(overpaid_amount),0) AS reconciliation_exposure FROM seller_payout_transfer_history WHERE seller_id=?").bind(id).first();
  const items=(await db.prepare("SELECT intent_id,order_id,amount,created_at,reconciliation_required,overpaid_amount FROM seller_payout_transfer_history WHERE seller_id=? AND intent_id>? ORDER BY intent_id LIMIT 51").bind(id,after).all()).results;
  return json({summary,items:items.slice(0,50),next:items.length>50?items[49].intent_id:null,simulation_only:true,real_transfer_enabled:false});
 }
 const b=await readBody(r);
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['intent_id','reference','confirmed','simulation_only'].includes(k))||!uuid(b.intent_id)||typeof b.reference!=='string'||b.reference.trim().length<4||b.reference.trim().length>80||b.confirmed!==true||b.simulation_only!==true)return err('Reservasi, referensi dan konfirmasi simulasi wajib.');
 const ref=b.reference.trim();
 try{
  const rows=await db.batch([
   db.prepare("INSERT INTO seller_payout_transfers(intent_id,amount,reference,actor_id,created_at) SELECT q.intent_id,q.amount,?,?,? FROM seller_payout_transfer_ready q WHERE q.intent_id=? AND ?>=q.approved_at AND ?>COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) AND NOT EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=?) ON CONFLICT(intent_id) DO NOTHING").bind(ref,user.id,time,b.intent_id,time,time,ref),
   db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'seller:payout_simulated',?,? WHERE changes()=1").bind(user.id,b.intent_id,time)
  ]);
  return rows[0].meta.changes?json({ok:true,simulation_only:true,real_transfer_enabled:false}):err('Reservasi, referensi atau periode kas tidak memenuhi syarat.',409);
 }catch(e){if(/seller_transfer_not_eligible|cash_period_closed|cash_reference_conflict|UNIQUE constraint/.test(String(e.message)))return err('Pencairan simulasi tidak memenuhi syarat.',409);throw e;}
}
