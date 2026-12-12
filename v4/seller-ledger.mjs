import {sellerHistoryAccess,principalRefundSQL,excessReturnedSQL} from './seller-attribution.mjs';
import {sellerCommissionReviewEnabled,sellerCommissionReviewReady} from './seller-commission-review.mjs';
import {sellerProgramStatus,sellerEffectiveRoleSql,sellerActiveSql} from './seller-program.mjs';
import {guildMembership} from './membership.mjs';
import {json,err} from './seller-program-response.mjs';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const discordId=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
const valid=(b,keys)=>b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).every(k=>keys.includes(k));
const ref=x=>typeof x==='string'&&x.trim().length>=4&&x.trim().length<=120;
export const sellerLedgerEnabled=env=>env.SELLER_LEDGER_CANDIDATE_ENABLED==='true'&&sellerCommissionReviewEnabled(env);
export async function sellerLedgerReady(db){
 try{return await sellerCommissionReviewReady(db)&&(await db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE (type='table' AND name IN ('seller_earning_entries','seller_payout_intents','seller_payout_decisions','seller_payout_consumed')) OR (type='view' AND name IN ('seller_earning_status','seller_refund_adjustments','seller_payout_balance')) OR (type='index' AND name='seller_payout_intent_order') OR (type='trigger' AND name IN ('seller_earning_guard','seller_earning_no_update','seller_earning_no_delete','seller_payout_intent_guard','seller_payout_decision_guard','seller_payout_intent_no_update','seller_payout_intent_no_delete','seller_payout_decision_no_update','seller_payout_decision_no_delete','seller_candidate_investor_distribution_hold','seller_payout_consumed_no_update','seller_payout_consumed_no_delete'))").first())?.n===20;}catch{return false;}
}
async function transferProjection(db){
 // Read persisted transfers even when the optional simulation flag is disabled.
 const row=await db.prepare("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='seller_payout_transfers') AS present, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='seller_payout_receipts') AS manual").first();
 if(row?.present!==0&&row?.present!==1)throw Error('Seller transfer inventory unavailable');
 if((row.manual!==0&&row.manual!==1)||(row.present===1&&row.manual===1))throw Error('Seller payout mode ambiguous');
 return {simulation:row.present===1,manual:row.manual===1};
}
export function sellerLedgerDisplayState(x,mode){
 if(x.consumed){
  if(mode.manual){
   if(x.facts_valid!==1||!Number.isSafeInteger(x.consumed_amount)||x.consumed_amount<=0||!Number.isSafeInteger(x.net_commission)||x.net_commission<0||x.net_commission>x.consumed_amount)return 'consumed_review';
   return x.net_commission<x.consumed_amount?'manual_paid_adjusted':'manual_paid';
  }
  if(x.simulated_transferred)return x.held?'simulated_paid_hold':'simulated_paid';
  return 'consumed_review';
 }
 if(x.facts_valid!==1)return 'held_unpaid';
 if(x.payable_amount===0)return 'zero_entitlement';
 if(x.current_reserved)return x.intent_state==='approved'?'approved':'pending';
 if(x.intent_id&&x.intent_state!=='rejected'&&x.intent_amount!==x.payable_amount)return 'refund_reapproval';
 return x.intent_state==='rejected'?'rejected':'unreserved';
}
async function summary(db,id,mode,after){
 const transferField=mode.simulation?",EXISTS(SELECT 1 FROM seller_payout_transfers t WHERE t.intent_id=i.id) AS simulated_transferred":",0 AS simulated_transferred";
 const receiptSQL=mode.manual?", receipts AS (SELECT COALESCE(SUM(amount),0) AS recorded_paid,COALESCE(SUM(overpaid_amount),0) AS manual_reconciliation_exposure FROM seller_manual_payout_history WHERE seller_id=?)":"";
 const paid="status='completed' AND payment_state='paid' AND NOT "+principalRefundSQL('v')+" AND actual_receipts-"+excessReturnedSQL('v')+"=invoice_amount AND invoice_base=base_amount";
 const row=await db.prepare("WITH sales AS (SELECT COUNT(*) AS attributed_orders,COALESCE(SUM(base_amount),0) AS attributed_base,COUNT(CASE WHEN "+paid+" THEN 1 END) AS completed_paid_orders,COALESCE(SUM(CASE WHEN "+paid+" THEN base_amount ELSE 0 END),0) AS completed_paid_base,COUNT(CASE WHEN "+principalRefundSQL('v')+" THEN 1 END) AS refund_review_orders FROM seller_commission_review_source v WHERE seller_id=?), ledger AS (SELECT COALESCE(SUM(amount),0) AS recorded_candidate,COALESCE(SUM(refund_reduction),0) AS refund_reduction,COALESCE(SUM(net_commission),0) AS net_commission,COALESCE(SUM(CASE WHEN held=1 THEN amount ELSE 0 END),0) AS held,COALESCE(SUM(CASE WHEN held=0 AND reserved=1 THEN amount ELSE 0 END),0) AS reserved,COALESCE(SUM(CASE WHEN held=0 AND reserved=0 THEN amount ELSE 0 END),0) AS unreserved FROM seller_earning_status WHERE seller_id=?), buckets AS (WITH scoped AS (SELECT e.*, e.consumed AS transferred FROM seller_payout_balance e WHERE e.seller_id=?) SELECT COALESCE(SUM(CASE WHEN transferred=1 AND held=0 THEN amount ELSE 0 END),0) AS simulated_paid_clear,COALESCE(SUM(CASE WHEN transferred=1 AND held=1 THEN amount ELSE 0 END),0) AS simulated_paid_held,COALESCE(SUM(CASE WHEN transferred=0 AND held=1 THEN amount ELSE 0 END),0) AS held_unpaid,COALESCE(SUM(CASE WHEN transferred=0 AND held=0 AND reserved=1 THEN amount ELSE 0 END),0) AS reserved_unpaid,COALESCE(SUM(CASE WHEN transferred=0 AND held=0 AND reserved=0 THEN amount ELSE 0 END),0) AS unreserved_unpaid FROM scoped), available AS (SELECT COALESCE(SUM(CASE WHEN current_reserved=0 THEN payable_amount ELSE 0 END),0) AS available_to_request,COALESCE(SUM(CASE WHEN current_reserved=1 THEN payable_amount ELSE 0 END),0) AS active_reservation,COALESCE(SUM(CASE WHEN facts_valid=0 AND consumed=0 THEN net_commission ELSE 0 END),0) AS net_held_unpaid,COALESCE(SUM(payable_amount),0) AS net_payable,COALESCE(SUM(CASE WHEN consumed=1 THEN net_commission ELSE 0 END),0) AS net_consumed_entitlement FROM seller_payout_balance WHERE seller_id=?)"+receiptSQL+", page AS (SELECT e.order_id,e.amount,e.refund_reduction,e.net_commission,e.held,e.reserved,e.payable_amount,e.current_reserved,e.consumed,(SELECT c.amount FROM seller_payout_consumed c WHERE c.order_id=e.order_id) AS consumed_amount,e.facts_valid,e.created_at,i.id AS intent_id,i.amount AS intent_amount,COALESCE(d.decision,CASE WHEN i.id IS NOT NULL THEN 'pending' ELSE NULL END) AS intent_state"+transferField+" FROM seller_payout_balance e LEFT JOIN seller_payout_intents i ON i.id=(SELECT x.id FROM seller_payout_intents x JOIN seller_payout_balance b ON b.order_id=x.order_id AND b.seller_id=e.seller_id WHERE x.order_id=e.order_id ORDER BY CASE WHEN x.amount=b.payable_amount AND b.current_reserved=1 AND NOT EXISTS(SELECT 1 FROM seller_payout_decisions z WHERE z.intent_id=x.id AND z.decision='rejected') THEN 0 ELSE 1 END,x.created_at DESC,x.rowid DESC LIMIT 1) LEFT JOIN seller_payout_decisions d ON d.intent_id=i.id WHERE e.seller_id=? AND (?='' OR EXISTS(SELECT 1 FROM seller_payout_balance b WHERE b.seller_id=e.seller_id AND b.order_id=? AND (e.created_at<b.created_at OR (e.created_at=b.created_at AND e.order_id>b.order_id)))) ORDER BY e.created_at DESC,e.order_id LIMIT 51) SELECT sales.*,ledger.*,buckets.*,available.*"+(mode.manual?",receipts.*":"")+", (SELECT json_group_array(json_object('order_id',order_id,'amount',amount,'refund_reduction',refund_reduction,'net_commission',net_commission,'held',held,'reserved',reserved,'payable_amount',payable_amount,'current_reserved',current_reserved,'consumed',consumed,'consumed_amount',consumed_amount,'facts_valid',facts_valid,'created_at',created_at,'intent_id',intent_id,'intent_amount',intent_amount,'intent_state',intent_state,'simulated_transferred',simulated_transferred)) FROM page) AS page_json FROM sales CROSS JOIN ledger CROSS JOIN buckets CROSS JOIN available"+(mode.manual?" CROSS JOIN receipts":"")).bind(id,id,id,id,...(mode.manual?[id]:[]),id,after,after).first();
 if(!row||typeof row.page_json!=='string')throw Error('Seller snapshot unavailable');
 const {attributed_orders,attributed_base,completed_paid_orders,completed_paid_base,refund_review_orders,page_json,...ledger}=row;
 if(!mode.simulation){ledger.consumed_journal_clear=ledger.simulated_paid_clear;ledger.consumed_journal_held=ledger.simulated_paid_held;ledger.simulated_paid_clear=0;ledger.simulated_paid_held=0;}
 if(mode.manual)ledger.balance_mode='manual_receipts';
 return {sales:{attributed_orders,attributed_base,completed_paid_orders,completed_paid_base,refund_review_orders},ledger,rows:JSON.parse(page_json),cash_payout_enabled:false,candidate_only:true};
}
async function write(db,stmt,user,action,target,time){
 const result=await db.batch([stmt,db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,?,? WHERE changes()=1").bind(user.id,action,target,time)]);
 return result[0].meta.changes?json({ok:true,cash_payout_enabled:false}):err('Kelayakan atau status sudah berubah.',409);
}
export async function sellerLedger({p,m,url,user,env,readBody,r,verify=id=>guildMembership(env,id,env.DISCORD_MEMBERSHIP_FETCH||fetch),time=Math.floor(Date.now()/1000)}){
 const self=p==='/api/seller/ledger',admin=p==='/api/team/seller-ledger';
 if(!self&&!admin)return null;
 if(admin&&user.role!=='owner')return err('Khusus Owner.',403);
 if(!['GET','POST'].includes(m))return err('Metode tidak diizinkan.',405);
 const db=env.DB;if(!sellerLedgerEnabled(env)||!await sellerLedgerReady(db))return err('Ledger kandidat belum diaktifkan.',503);
 const access=self?await sellerProgramStatus(db,user,env,verify):null;
 if(self&&!access&&(m!=='GET'||!await sellerHistoryAccess(db,user)))return err('Hak Seller belum terverifikasi.',403);
 if(m==='GET'){
  const id=self?user.id:url.searchParams.get('seller_id');
  if(!discordId(id)||!self&&url.searchParams.getAll('seller_id').length!==1)return err('Seller tidak valid.',400);
  const after=url.searchParams.get('after')||'';if(url.searchParams.getAll('after').length>1||after&&!uuid(after))return err('Cursor tidak valid.',400);
  const mode=await transferProjection(db);
  const {rows,...data}=await summary(db,id,mode,after);
  return json({...data,read_only:self&&!access,items:rows.slice(0,50).map(x=>({...x,display_state:sellerLedgerDisplayState(x,mode)})),next:rows.length>50?rows[49].order_id:null});
 }
 const b=await readBody(r);
 if(self){
  if(!valid(b,['order_id','confirmed'])||!uuid(b.order_id)||b.confirmed!==true)return err('Order dan konfirmasi wajib.');
  const id=crypto.randomUUID();
  return write(db,db.prepare("INSERT INTO seller_payout_intents(id,order_id,seller_id,amount,created_at) SELECT ?,e.order_id,e.seller_id,e.payable_amount,? FROM seller_payout_balance e JOIN users u ON u.id=e.seller_id WHERE e.order_id=? AND e.seller_id=? AND e.current_reserved=0 AND e.payable_amount>0 AND e.created_at<=? AND ("+sellerEffectiveRoleSql+")=? AND u.role=? AND NOT EXISTS(SELECT 1 FROM account_suspensions s WHERE s.user_id=u.id) AND COALESCE((SELECT MAX(id) FROM seller_program_versions WHERE user_id=u.id),0)=? AND ("+sellerActiveSql+")=1").bind(id,time,b.order_id,user.id,time,user.role,access.base_role,access.revision),user,'seller:payout_intent',id,time);
 }
 if(b?.action==='record'){
  if(!valid(b,['action','order_id','reference','confirmed'])||!uuid(b.order_id)||!ref(b.reference)||b.confirmed!==true)return err('Order, referensi dan konfirmasi wajib.');
  return write(db,db.prepare("INSERT INTO seller_earning_entries(order_id,seller_id,amount,actor_id,reference,created_at) SELECT r.order_id,r.seller_id,r.commission,?,?,? FROM seller_commission_reviews r JOIN seller_commission_review_ready q ON q.order_id=r.order_id WHERE r.order_id=? AND q.exact_commission=r.commission AND r.created_at<=? ON CONFLICT(order_id) DO NOTHING") .bind(user.id,b.reference.trim(),time,b.order_id,time),user,'seller:candidate_earning',b.order_id,time);
 }
 if(!valid(b,['action','intent_id','reference','confirmed'])||!['approved','rejected'].includes(b.action)||!uuid(b.intent_id)||!ref(b.reference)||b.confirmed!==true)return err('Keputusan, referensi dan konfirmasi wajib.');
 return write(db,db.prepare("INSERT INTO seller_payout_decisions(intent_id,decision,actor_id,reference,created_at) SELECT i.id,?,?,?,? FROM seller_payout_intents i JOIN seller_payout_balance e ON e.order_id=i.order_id WHERE i.id=? AND i.created_at<=? AND (?='rejected' OR (e.payable_amount=i.amount AND e.payable_amount>0)) ON CONFLICT(intent_id) DO NOTHING").bind(b.action,user.id,b.reference.trim(),time,b.intent_id,time,b.action),user,'seller:payout_intent_'+b.action,b.intent_id,time);
}
