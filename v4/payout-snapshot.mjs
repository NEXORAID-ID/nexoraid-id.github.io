// Read balances and the paginated history from one SQLite statement/snapshot.
// Null workerId is reserved for the already-authorized Owner caller.
export async function payoutSnapshot(db,{workerId,cursor=''}){
 const where=workerId===null?'1=1':'worker_id=?';
 const args=workerId===null?[]:[workerId];
 const row=await db.prepare(`WITH earned AS (
  SELECT COALESCE(SUM(worker_share),0) AS earned FROM all_order_settlements WHERE ${where}
 ), scoped AS (
  SELECT id,worker_id,amount,state,created_at,reviewed_at FROM payout_requests WHERE ${where}
 ), totals AS (
  SELECT COALESCE(SUM(CASE WHEN state='paid' THEN amount ELSE 0 END),0) AS paid,
   COALESCE(SUM(CASE WHEN state='pending' THEN amount ELSE 0 END),0) AS pending FROM scoped
 ), preview AS (
  SELECT s.*,a.approved_at FROM scoped s LEFT JOIN payout_approvals a ON a.payout_id=s.id
  WHERE s.id>? ORDER BY s.id LIMIT 51
 ) SELECT earned.earned,totals.paid,totals.pending,
  (SELECT json_group_array(json_object('id',id,'worker_id',worker_id,'amount',amount,'state',state,'created_at',created_at,'reviewed_at',reviewed_at,'approved_at',approved_at)) FROM (SELECT * FROM preview ORDER BY id)) AS items
 FROM earned CROSS JOIN totals`).bind(...args,...args,cursor).first();
 const items=JSON.parse(row.items);
 const {earned,paid,pending}=row;
 return {items:items.slice(0,50),next:items.length>50?items[49].id:null,balance:{earned,paid,pending,available:earned-paid-pending}};
}
