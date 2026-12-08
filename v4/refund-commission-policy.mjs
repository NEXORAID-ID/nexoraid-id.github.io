// Read-only adjustments; immutable settlement and cash history remains separate.
export async function refundPolicyReady(db){
 try{return (await db.prepare("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='view' AND name='refund_commission_policy_v34') AS installed").first())?.installed===1;}catch{return false;}
}
export async function refundCommissionReport(db,{start,end}){
 const row=await db.prepare("SELECT (SELECT COUNT(*) FROM refund_commission_reversals WHERE first_refund_at>=? AND first_refund_at<?) AS reversed_orders,(SELECT COALESCE(SUM(worker_share),0) FROM refund_commission_reversals WHERE first_refund_at>=? AND first_refund_at<?) AS worker_reversed,(SELECT COALESCE(SUM(owner_share),0) FROM refund_commission_reversals WHERE first_refund_at>=? AND first_refund_at<?) AS owner_reversed,(SELECT COALESCE(SUM(MAX(0,paid-earned)),0) FROM worker_commission_balance_v34) AS worker_recovery_due").bind(start,end,start,end,start,end).first();
 return {...row,distributable_profit_certified:false};
}
