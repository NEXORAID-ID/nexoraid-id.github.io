// Fixed SQL, aggregate counts only. No identities, amounts, credentials or rows leave D1.
// Separate event coverage from invariants: zero events never means live UAT passed.
export const acceptanceCounters=Object.freeze({
 settlements:'SELECT COUNT(*) FROM all_order_settlements',
 missing_cost:'SELECT COUNT(*) FROM all_order_settlements s LEFT JOIN order_cost_basis c ON c.order_id=s.order_id WHERE c.order_id IS NULL',
 settlement_mismatch:'SELECT COUNT(*) FROM all_order_settlements WHERE gross<>worker_share+owner_share',
 duplicate_settlement_orders:'SELECT COUNT(*) FROM (SELECT order_id FROM all_order_settlements GROUP BY order_id HAVING COUNT(*)>1)',
 duplicate_cash_references:"SELECT COUNT(*) FROM (SELECT trim(reference) FROM cash_movements WHERE reference IS NOT NULL AND length(trim(reference))>0 GROUP BY trim(reference) HAVING COUNT(*)>1)",
 seller_attributions:'SELECT COUNT(*) FROM seller_sale_attributions',
 seller_earnings:'SELECT COUNT(*) FROM seller_earning_entries',
 seller_refund_adjustments:'SELECT COUNT(*) FROM seller_refund_adjustments',
 seller_payout_receipts:'SELECT COUNT(*) FROM seller_payout_receipts',
 seller_refunded_payable:'SELECT COUNT(*) FROM seller_payout_balance b JOIN refunded_commission_orders r ON r.order_id=b.order_id WHERE b.payable_amount<>0',
 seller_payout_receipt_mismatch:'SELECT COUNT(*) FROM seller_payout_receipts r LEFT JOIN seller_payout_consumed c ON c.intent_id=r.intent_id WHERE c.intent_id IS NULL OR c.amount<>r.amount',
 seller_payout_reconciliation:'SELECT COUNT(*) FROM seller_manual_payout_history WHERE reconciliation_required=1',
 worker_payouts_paid:"SELECT COUNT(*) FROM payout_requests WHERE state='paid'",
 worker_recovery_required:'SELECT COUNT(*) FROM worker_commission_balance_v34 WHERE paid>earned',
 orders_delivered:'SELECT COUNT(*) FROM web_ticket_outbox WHERE delivered_at IS NOT NULL',
 delivered_link_mismatch:"SELECT COUNT(*) FROM web_ticket_outbox q JOIN orders o ON o.id=q.order_id LEFT JOIN order_ticket_links l ON l.order_id=q.order_id WHERE q.delivered_at IS NOT NULL AND (l.order_id IS NULL OR l.channel_id IS NOT q.channel_id OR l.customer_id IS NOT o.customer_id OR l.guild_id IS NOT '1487728359482851348' OR q.message_id IS NULL OR q.channel_id IS NULL)",
 active_orders_pending:"SELECT COUNT(*) FROM orders o LEFT JOIN web_ticket_outbox q ON q.order_id=o.id WHERE o.status NOT IN ('completed','cancelled') AND (q.order_id IS NULL OR q.delivered_at IS NULL)",
 active_sessions:"SELECT COUNT(*) FROM sessions WHERE expires_at>CAST(strftime('%s','now') AS INTEGER)",
 workers_on:'SELECT COUNT(*) FROM worker_presence WHERE available=1',
 workers_off:'SELECT COUNT(*) FROM worker_presence WHERE available=0',
 automatic_assignments:"SELECT COUNT(*) FROM audit_events WHERE action='order:auto_assign'",
 closure_fences_closed:'SELECT COUNT(*) FROM ticket_closure_fences WHERE closed_at IS NOT NULL'
});
const names=Object.keys(acceptanceCounters);
export function acceptanceInventoryQuery(){return 'SELECT '+names.map(k=>'('+acceptanceCounters[k]+') AS '+k).join(',');}
export function inspectAcceptanceInventory(rows){
 if(!Array.isArray(rows)||rows.length!==1||!rows[0]||Object.keys(rows[0]).length!==names.length||names.some(k=>!Object.hasOwn(rows[0],k)||!Number.isSafeInteger(rows[0][k])||rows[0][k]<0))throw Error('Acceptance aggregate response invalid');
 const counts=Object.fromEntries(names.map(k=>[k,rows[0][k]]));
 const invariants=['settlement_mismatch','duplicate_settlement_orders','duplicate_cash_references','seller_refunded_payable','seller_payout_receipt_mismatch','delivered_link_mismatch'];
 const anomalies=invariants.filter(k=>counts[k]>0);
 const review=['missing_cost','seller_payout_reconciliation','worker_recovery_required','active_orders_pending'].filter(k=>counts[k]>0);
 return {read_only:true,counts,anomalies,review,structurallyConsistent:anomalies.length===0,financeEventCoverage:{settlement:counts.settlements>0,sellerEarning:counts.seller_earnings>0,sellerPayout:counts.seller_payout_receipts>0,workerPayout:counts.worker_payouts_paid>0},actualTransactionUatVerified:false,netProfitCertified:false,historicalArchiveComplete:false};
}
