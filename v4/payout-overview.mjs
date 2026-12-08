// One statement: payout balances and the paginated requests share one D1 snapshot.
export async function payoutOverview(db,user,cursor='',refundPolicy=false){
 const own=user.role!=='owner',filter=own?'worker_id=?':'1=1',args=own?[user.id]:[];
 const source=refundPolicy?'commission_eligible_settlements':'all_order_settlements';
 const row=await db.prepare(`WITH earned AS (SELECT COALESCE(SUM(worker_share),0) AS earned FROM ${source} WHERE ${filter}),
 requests AS (SELECT p.id,p.worker_id,p.amount,p.state,p.created_at,p.reviewed_at,(SELECT approved_at FROM payout_approvals WHERE payout_id=p.id) AS approved_at FROM payout_requests p WHERE ${filter}),
 spent AS (SELECT COALESCE(SUM(CASE WHEN state='paid' THEN amount ELSE 0 END),0) AS paid,COALESCE(SUM(CASE WHEN state='pending' THEN amount ELSE 0 END),0) AS pending FROM requests)
 SELECT earned,paid,pending,earned-paid-pending AS available,
 (SELECT json_group_array(json_object('id',id,'worker_id',worker_id,'amount',amount,'state',state,'created_at',created_at,'reviewed_at',reviewed_at,'approved_at',approved_at)) FROM (SELECT * FROM requests WHERE id>? ORDER BY id LIMIT 51)) AS items
 FROM earned CROSS JOIN spent`).bind(...args,...args,cursor).first();
 const {items:raw,...balance}=row,items=JSON.parse(raw);
 return {balance:{...balance,...(refundPolicy?{refund_recovery_due:Math.max(0,balance.paid-balance.earned)}:{})},items:items.slice(0,50),next:items.length>50?items[49].id:null};
}
