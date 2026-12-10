// Read-only adjustments; immutable settlement and cash history remains separate.
export async function refundPolicyReady(db){
 // A proven absent marker permits a legacy rehearsal; an unavailable or
 // partially installed policy must never silently increase payout entitlement.
 const row=await db.prepare("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='view' AND name='refund_commission_policy_v34') AS installed,(SELECT COUNT(*) FROM sqlite_master WHERE name IN ('commission_eligible_settlements','refund_commission_reversals','refunded_commission_orders','worker_commission_balance_v34','payout_refund_approval_guard_v34','payout_refund_paid_guard_v34','seller_refunded_review_guard_v34','seller_refunded_earning_guard_v34')) AS guards").first();
 if(row?.installed===0&&row.guards===0)return false;
 if(row?.installed===1&&row.guards===8)return true;
 throw Error('Refund commission schema unavailable or incomplete.');
}
export async function refundCommissionReport(db,{start,end}){
 const row=await db.prepare("SELECT (SELECT COUNT(*) FROM refund_commission_reversals WHERE first_refund_at>=? AND first_refund_at<?) AS reversed_orders,(SELECT COALESCE(SUM(worker_share),0) FROM refund_commission_reversals WHERE first_refund_at>=? AND first_refund_at<?) AS worker_reversed,(SELECT COALESCE(SUM(owner_share),0) FROM refund_commission_reversals WHERE first_refund_at>=? AND first_refund_at<?) AS owner_reversed,(SELECT COALESCE(SUM(MAX(0,paid-earned)),0) FROM worker_commission_balance_v34) AS worker_recovery_due").bind(start,end,start,end,start,end).first();
 return {...row,distributable_profit_certified:false};
}

// Current entitlement by settlement period, not a certified historical accrual snapshot.
// Refund proceeds remain in actual cash reporting, never distributable margin.
export async function refundEligibleMargin(db,{start,end}){
 const row=await db.prepare(`WITH period(start_at,end_at) AS (VALUES(?,?)),
 settlements AS (SELECT s.*,c.amount AS cost,EXISTS(SELECT 1 FROM refunded_commission_orders r WHERE r.order_id=s.order_id) AS refunded FROM all_order_settlements s LEFT JOIN order_cost_basis c ON c.order_id=s.order_id,period p WHERE s.created_at>=p.start_at AND s.created_at<p.end_at),
 totals AS (SELECT COALESCE(SUM(CASE WHEN refunded=0 THEN owner_share ELSE 0 END),0) AS eligible_owner_share,COALESCE(SUM(cost),0) AS recorded_cost,COUNT(CASE WHEN cost IS NULL THEN 1 END) AS missing_cost_count,COALESCE(SUM(CASE WHEN refunded=1 THEN gross ELSE 0 END),0) AS excluded_refunded_gross FROM settlements)
 SELECT totals.*,(SELECT COALESCE(SUM(e.amount),0) FROM seller_earning_entries e JOIN settlements s ON s.order_id=e.order_id WHERE s.refunded=0) AS eligible_seller_commission,(SELECT COALESCE(SUM(amount),0) FROM operating_expenses,period p WHERE created_at>=p.start_at AND created_at<p.end_at) AS expenses FROM totals`).bind(start,end).first();
 return {...row,known_eligible_margin:row.eligible_owner_share-row.recorded_cost-row.eligible_seller_commission-row.expenses,net_profit_certified:false,basis:'current_entitlement_by_settlement_period'};
}
