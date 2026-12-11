// Single-statement read snapshot for settlement, cash and cost attribution.
// Recorded margin is not certified net profit; retain existing definitions.
export async function financialReport(db,{start,end,annual=false}){
 const bucket=annual?"strftime('%Y-%m',created_at,'unixepoch','+7 hours')":"date(created_at,'unixepoch','+7 hours')";
 const cashBucket=annual?"strftime('%Y-%m',event_at,'unixepoch','+7 hours')":"date(event_at,'unixepoch','+7 hours')";
 const row=await db.prepare(`WITH period(start_at,end_at) AS (VALUES(?,?)),
 settlements AS (SELECT s.* FROM all_order_settlements s,period p WHERE s.created_at>=p.start_at AND s.created_at<p.end_at),
 settlement_totals AS (SELECT COALESCE(SUM(gross),0) AS gross,COALESCE(SUM(worker_share),0) AS worker_share,COALESCE(SUM(owner_share),0) AS owner_share,COUNT(CASE WHEN gross<>worker_share+owner_share THEN 1 END) AS settlement_mismatch_count FROM settlements),
 attribution AS (SELECT COALESCE(SUM(c.amount),0) AS cost_basis_total,COUNT(CASE WHEN c.order_id IS NULL THEN 1 END) AS cost_basis_missing,COUNT(*) AS settlement_count,COUNT(c.order_id) AS cost_basis_recorded,COALESCE(SUM(CASE WHEN c.order_id IS NULL THEN s.owner_share ELSE 0 END),0) AS unattributed_owner_share,COALESCE(SUM(CASE WHEN c.order_id IS NOT NULL THEN s.owner_share-c.amount ELSE 0 END),0) AS known_contribution_margin FROM settlements s LEFT JOIN order_cost_basis c ON c.order_id=s.order_id),
 cash_days AS (SELECT ${cashBucket} AS day,SUM(CASE WHEN delta>0 THEN delta ELSE 0 END) AS incoming,SUM(CASE WHEN delta<0 THEN -delta ELSE 0 END) AS outgoing,SUM(delta) AS net,COUNT(*) AS movement_count FROM cash_movements,period p WHERE event_at>=p.start_at AND event_at<p.end_at GROUP BY day ORDER BY day)
 SELECT a.*,s.*,
 (SELECT COALESCE(SUM(amount),0) FROM operating_expenses,period p WHERE created_at>=p.start_at AND created_at<p.end_at) AS expenses,
 (SELECT COALESCE(SUM(delta),0) FROM cash_order_movements,period p WHERE kind='payment' AND event_at>=p.start_at AND event_at<p.end_at) AS received,
 (SELECT COALESCE(SUM(-delta),0) FROM cash_order_movements,period p WHERE kind='refund' AND event_at>=p.start_at AND event_at<p.end_at) AS refunded,
 (SELECT COALESCE(SUM(amount),0) FROM completed_refunds,period p WHERE created_at>=p.start_at AND created_at<p.end_at) AS completed_refund_cost,
 (SELECT COALESCE(SUM(amount),0) FROM payout_requests,period p WHERE state='paid' AND reviewed_at>=p.start_at AND reviewed_at<p.end_at) AS paid_out,
 (SELECT COALESCE(SUM(-delta),0) FROM cash_movements,period p WHERE kind='seller:payout' AND event_at>=p.start_at AND event_at<p.end_at) AS seller_paid_out,
 (SELECT json_group_array(json_object('day',day,'gross',gross,'owner_share',owner_share)) FROM (SELECT ${bucket} AS day,SUM(gross) AS gross,SUM(owner_share) AS owner_share FROM settlements GROUP BY day ORDER BY day)) AS daily,
 (SELECT json_group_array(json_object('day',day,'incoming',incoming,'outgoing',outgoing,'net',net,'movement_count',movement_count)) FROM cash_days) AS cash_daily
 FROM attribution a CROSS JOIN settlement_totals s`).bind(start,end).first();
 const {daily:rawDaily,cash_daily:rawCash,...totals}=row;
 const daily=JSON.parse(rawDaily),cash_daily=JSON.parse(rawCash);
 const cash_month=cash_daily.reduce((a,d)=>({incoming:a.incoming+d.incoming,outgoing:a.outgoing+d.outgoing,net:a.net+d.net,movement_count:a.movement_count+d.movement_count}),{incoming:0,outgoing:0,net:0,movement_count:0});
 return {...totals,recorded_margin:totals.owner_share-totals.expenses-totals.completed_refund_cost,total_team_paid_out:totals.paid_out+totals.seller_paid_out,daily,cash_daily,cash_month};
}

// Owner-only all-time receipt totals. Actual verified money is not settlement or profit.
const receiptCTEs=`movement AS (SELECT COALESCE(SUM(CASE WHEN kind='payment' THEN delta ELSE 0 END),0) AS received,COALESCE(SUM(CASE WHEN kind='refund' THEN -delta ELSE 0 END),0) AS refunded FROM cash_order_movements),
 active AS (SELECT COUNT(CASE WHEN p.received>0 THEN 1 END) AS active_received_orders,COALESCE(SUM(MAX(0,p.received-p.excess_returned-p.partial_returned)),0) AS active_received FROM order_payment_totals p JOIN orders o ON o.id=p.order_id WHERE o.status IN ('requested','claimed','confirmed','processing'))`;
export const ownerOrderPaymentsSQL=`WITH ${receiptCTEs} SELECT movement.*,received-refunded AS net_received,active.* FROM movement CROSS JOIN active`;
export async function ownerOrderPayments(db){return db.prepare(ownerOrderPaymentsSQL).first();}
// Same immutable ledger and one statement: receipt totals, settlement totals, and newest-first page.
export async function ownerSettlementPage(db,before=''){
 const row=await db.prepare(`WITH ${receiptCTEs}, boundary AS (SELECT created_at,order_id FROM all_order_settlements WHERE order_id=?),
 totals AS (SELECT COUNT(*) AS count,COALESCE(SUM(gross),0) AS gross,COALESCE(SUM(worker_share),0) AS worker_share,COALESCE(SUM(owner_share),0) AS owner_share FROM all_order_settlements),
 page AS (SELECT order_id,worker_id,kind,gross,worker_share,owner_share,created_at FROM all_order_settlements s WHERE ?='' OR EXISTS(SELECT 1 FROM boundary b WHERE s.created_at<b.created_at OR s.created_at=b.created_at AND s.order_id<b.order_id) ORDER BY created_at DESC,order_id DESC LIMIT 51)
 SELECT movement.*,received-refunded AS net_received,active.*,totals.*, (SELECT json_group_array(json_object('order_id',order_id,'worker_id',worker_id,'kind',kind,'gross',gross,'worker_share',worker_share,'owner_share',owner_share,'created_at',created_at)) FROM page) AS items FROM movement CROSS JOIN active CROSS JOIN totals`).bind(before,before).first();
 const {items,count,gross,worker_share,owner_share,...payments}=row;const all=JSON.parse(items),settlements=all.slice(0,50);
 return {payments,settlement:{count,gross,worker_share,owner_share},settlements,next:all.length>50?settlements.at(-1).order_id:null};
}
