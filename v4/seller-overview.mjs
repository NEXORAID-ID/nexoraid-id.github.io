// Read-only summary of the seller's own purchases, not resale revenue.
// The effective role must have been resolved by the authenticated session.
export async function sellerOverview(db,user){
 if(user.role!=='seller')return null;
 const totals=await db.prepare("SELECT COUNT(CASE WHEN f.state='paid' THEN 1 END) AS paid_invoices,COALESCE(SUM(CASE WHEN f.state='paid' THEN f.amount ELSE 0 END),0) AS verified_invoice_total FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id WHERE o.customer_id=?").bind(user.id).first();
 const enrollment=await db.prepare("SELECT o.status,f.state AS payment_state FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id WHERE o.customer_id=? AND o.service_id='seller' ORDER BY o.created_at DESC,o.id DESC LIMIT 1").bind(user.id).first();
 return {profile:{id:user.id,display_name:user.display_name,role:'seller'},paid_invoices:totals.paid_invoices,verified_invoice_total:totals.verified_invoice_total,enrollment:enrollment||null};
}
