import {sellerTransferEnabled,sellerTransferReady} from './seller-transfer-simulation.mjs';
import {sellerManualPayoutEnabled,sellerManualPayoutReady} from './seller-payout-manual.mjs';
import {json,err} from './seller-program-response.mjs';
// WIB month, half-open interval. No implied distribution authorization.
export function reconciliationPeriod(month){
 if(typeof month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return null;
 const [y,m]=month.split('-').map(Number);
 return {start:Date.UTC(y,m-1,1)/1000-25200,end:Date.UTC(y,m,1)/1000-25200};
}
export async function sellerFinancialReconciliation(db,{start,end},mode='simulation'){
 if(!['simulation','manual'].includes(mode))throw Error('Invalid payout mode');
 const history=mode==='manual'?'seller_manual_payout_history':'seller_payout_transfer_history',eventTime=mode==='manual'?'transferred_at':'created_at';
 // Recognition dates intentionally differ: completed settlements, recorded costs
 // tied to those settlements, journal recognition, and actual cash-event dates.
 // Pre-v34 read models did not reverse worker commission; keep historical schema compatibility.
 const policy=await db.prepare("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='view' AND name='refund_commission_policy_v34') AS installed").bind().first();
 const workerReversals=policy?.installed===1?"(SELECT COALESCE(SUM(r.worker_share),0) FROM refund_commission_reversals r JOIN all_order_settlements s ON s.order_id=r.order_id,period p WHERE MAX(r.first_refund_at,s.created_at)>=p.start_at AND MAX(r.first_refund_at,s.created_at)<p.end_at)":"0";
 const data=await db.prepare(`WITH period(start_at,end_at) AS (VALUES(?,?)),
 settlements AS (
  SELECT s.*,c.amount AS cost_basis,c.created_at AS cost_recorded_at FROM all_order_settlements s LEFT JOIN order_cost_basis c ON c.order_id=s.order_id,period p
  WHERE s.created_at>=p.start_at AND s.created_at<p.end_at
 ),
 earning_period AS (SELECT e.* FROM seller_earning_status e,period p WHERE e.created_at>=p.start_at AND e.created_at<p.end_at),
 transfer_period AS (SELECT t.* FROM ${history} t,period p WHERE t.${eventTime}>=p.start_at AND t.${eventTime}<p.end_at),
 cash_period AS (SELECT c.* FROM cash_movements c,period p WHERE c.event_at>=p.start_at AND c.event_at<p.end_at)
 SELECT
 (SELECT COUNT(*) FROM settlements) AS settlement_count,
 (SELECT COALESCE(SUM(gross),0) FROM settlements) AS gross,
 (SELECT COALESCE(SUM(worker_share),0) FROM settlements) AS fulfillment_cost,
 (SELECT COALESCE(SUM(owner_share),0) FROM settlements) AS owner_share_before_resale,
 (SELECT COUNT(*) FROM settlements WHERE gross<>worker_share+owner_share) AS settlement_mismatches,
 (SELECT COUNT(*) FROM settlements WHERE cost_basis IS NULL) AS missing_cost_count,
 (SELECT COUNT(*) FROM (SELECT order_id FROM settlements GROUP BY order_id HAVING COUNT(*)>1)) AS duplicate_settlement_orders,
 (SELECT COUNT(*) FROM settlements,period p WHERE cost_recorded_at>=p.end_at) AS late_cost_count,
 (SELECT COALESCE(SUM(cost_basis),0) FROM settlements,period p WHERE cost_recorded_at>=p.end_at) AS late_cost_amount,
 (SELECT COUNT(*) FROM settlements s JOIN seller_earning_entries e ON e.order_id=s.order_id,period p WHERE e.created_at>=p.end_at) AS late_seller_journal_count,
 (SELECT COALESCE(SUM(e.amount),0) FROM settlements s JOIN seller_earning_entries e ON e.order_id=s.order_id,period p WHERE e.created_at>=p.end_at) AS late_seller_journal_amount,
 (SELECT COALESCE(SUM(cost_basis),0) FROM settlements) AS recorded_cost_basis,
 (SELECT COALESCE(SUM(amount),0) FROM operating_expenses,period p WHERE created_at>=p.start_at AND created_at<p.end_at) AS operating_expenses,
 (SELECT COALESCE(SUM(amount),0) FROM completed_refunds,period p WHERE created_at>=p.start_at AND created_at<p.end_at) AS completed_refund_cost,
 ${workerReversals} AS worker_commission_refund_reduction,
 (SELECT COALESCE(SUM(amount),0) FROM earning_period) AS seller_commission_recorded,
 (SELECT COALESCE(SUM(reduction),0) FROM seller_refund_adjustments a,period p WHERE a.recognized_at>=p.start_at AND a.recognized_at<p.end_at) AS seller_commission_refund_reduction,
 (SELECT COALESCE(SUM(amount),0) FROM transfer_period) AS seller_payout_recorded,
 (SELECT COALESCE(SUM(CASE WHEN delta>0 THEN delta ELSE 0 END),0) FROM cash_period) AS cash_in,
 (SELECT COALESCE(SUM(CASE WHEN delta<0 THEN -delta ELSE 0 END),0) FROM cash_period) AS cash_out,
 (SELECT COALESCE(SUM(delta),0) FROM cash_period) AS cash_net,
 (SELECT COUNT(*) FROM cash_period WHERE reference IS NULL OR length(trim(reference))<4) AS missing_cash_reference_count,
 (SELECT COUNT(*) FROM (SELECT trim(reference) FROM cash_movements WHERE reference IS NOT NULL GROUP BY trim(reference) HAVING COUNT(*)>1)) AS duplicate_cash_reference_groups,
 (SELECT COUNT(*) FROM seller_commission_review_source v JOIN settlements s ON s.order_id=v.order_id LEFT JOIN seller_earning_entries e ON e.order_id=v.order_id WHERE e.order_id IS NULL) AS attributed_settlements_without_journal,
 (SELECT COALESCE(SUM(net_commission),0) FROM seller_payout_balance WHERE facts_valid=0 AND consumed=0) AS current_held_journal,
 (SELECT COUNT(*) FROM seller_payout_balance WHERE facts_valid=0 AND consumed=0) AS current_invalid_unpaid_count,
 (SELECT COALESCE(SUM(payable_amount),0) FROM seller_payout_balance WHERE current_reserved=1) AS current_reserved_payable,
 (SELECT COALESCE(SUM(payable_amount),0) FROM seller_payout_balance WHERE current_reserved=0) AS current_available_payable,
 (SELECT COALESCE(SUM(overpaid_amount),0) FROM ${history} WHERE reconciliation_required=1) AS current_transfer_reconciliation_exposure,
 (SELECT COUNT(*) FROM ${history} WHERE reconciliation_required=1) AS current_transfer_review_count,
 (SELECT COUNT(*) FROM ${history} WHERE reconciliation_required=1 AND COALESCE(overpaid_amount,0)=0) AS current_transfer_review_without_known_exposure_count,
 (SELECT COALESCE(SUM(payable_amount),0) FROM seller_payout_balance) AS current_unpaid_eligible_journal,
 EXISTS(SELECT 1 FROM cash_opening WHERE id=1) AS cash_opening_recorded,
 (SELECT effective_at FROM cash_opening WHERE id=1) AS cash_opening_effective_at,
 (SELECT COUNT(*) FROM cash_movements WHERE event_at IS NULL OR typeof(event_at)<>'integer' OR event_at<0) AS invalid_cash_date_count
 `).bind(start,end).first();
 // Book commission once on journal recognition. Payment is a cash movement,
 // not an additional expense. Refund reductions recognize their event-date adjustment.
 const margin=data.owner_share_before_resale-data.recorded_cost_basis-data.operating_expenses-data.completed_refund_cost-data.seller_commission_recorded+data.seller_commission_refund_reduction+data.worker_commission_refund_reduction;
 const reasons=[];
 for(const [key,reason] of [['missing_cost_count','missing_order_cost'],['duplicate_settlement_orders','duplicate_settlement_order'],['late_cost_count','cost_recorded_after_period'],['late_seller_journal_count','seller_commission_recorded_after_period'],['invalid_cash_date_count','invalid_cash_event_date'],['settlement_mismatches','settlement_mismatch'],['missing_cash_reference_count','missing_cash_reference'],['duplicate_cash_reference_groups','duplicate_cash_reference'],['attributed_settlements_without_journal','unrecorded_seller_commission'],['current_invalid_unpaid_count','held_seller_commission'],['current_transfer_reconciliation_exposure','refund_after_transfer']])if(data[key]>0)reasons.push(reason);
 if(data.current_transfer_review_without_known_exposure_count>0)reasons.push('consumed_payout_requires_review');
 if(!data.cash_opening_recorded)reasons.push('cash_opening_missing');
 else if(data.cash_opening_effective_at>=start)reasons.push('cash_opening_not_before_period');
 // Even if internally reconciled, a synthetic calculation cannot establish
 // actual distributable profit or amend investor agreement / existing report.
 return {...data,seller_payout_simulated:mode==='simulation'?data.seller_payout_recorded:0,seller_payout_external:mode==='manual'?data.seller_payout_recorded:0,payout_mode:mode,known_margin_before_unrecorded_costs:margin,book_net_profit:margin,book_profit_state:reasons.length?'needs_reconciliation':data.settlement_count===0?'no_settlements':'recorded_complete',reconciliation_flags:reasons,requires_reconciliation:reasons.length>0,net_profit_certified:false,investor_distribution_authorized:false,simulation_only:mode==='simulation',recognition_basis:'current_recorded_costs_and_journal_event_dates',historical_snapshot_certified:false};
}
export async function sellerReconciliation({p,m,url,user,env}){
 if(p!=='/api/team/seller-financial-reconciliation')return null;
 if(user.role!=='owner')return err('Khusus Owner.',403);
 if(m!=='GET')return err('Metode tidak diizinkan.',405);
 const manual=sellerManualPayoutEnabled(env)&&await sellerManualPayoutReady(env.DB);
 const simulation=sellerTransferEnabled(env)&&await sellerTransferReady(env.DB);
 if(manual===simulation)return err('Mode rekonsiliasi belum tersedia atau tidak valid.',503);
 const month=url.searchParams.get('month'),period=reconciliationPeriod(month);
 if(!period)return err('Periode YYYY-MM tidak valid.');
 return json({month,...period,...await sellerFinancialReconciliation(env.DB,period,manual?'manual':'simulation')});
}
