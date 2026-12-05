// Read-only summary of the seller's own purchases, not resale revenue.
// The effective role must have been resolved by the authenticated session.
export async function sellerOverview(db,user){
 if(user.role!=='seller')return null;
 const totals=await db.prepare("SELECT COUNT(CASE WHEN f.state='paid' THEN 1 END) AS paid_invoices,COALESCE(SUM(CASE WHEN f.state='paid' THEN f.amount ELSE 0 END),0) AS verified_invoice_total FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id WHERE o.customer_id=?").bind(user.id).first();
 const enrollment=await db.prepare("SELECT o.status,f.state AS payment_state FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id WHERE o.customer_id=? AND o.service_id='seller' ORDER BY o.created_at DESC,o.id DESC LIMIT 1").bind(user.id).first();
 return {profile:{id:user.id,display_name:user.display_name,role:'seller'},paid_invoices:totals.paid_invoices,verified_invoice_total:totals.verified_invoice_total,enrollment:enrollment||null};
}

// Join Seller purchases are the existing enrollment record; they are not
// resale earnings or automatic permission grants.
export async function sellerEnrollment(db,user){
 if(!['customer','seller'].includes(user.role))return null;
 const enrollment=await db.prepare("SELECT o.id AS order_id,o.status,f.state AS payment_state,o.created_at FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id WHERE o.customer_id=? AND o.service_id='seller' ORDER BY o.created_at DESC,o.id DESC LIMIT 1").bind(user.id).first();
 return {role:user.role,enrollment:enrollment||null};
}
export async function sellerReviewQueue(db,user,after=''){
 if(user.role!=='owner')return null;
 const rows=(await db.prepare(`SELECT u.id AS user_id,u.display_name,CASE WHEN EXISTS(SELECT 1 FROM management_grants g WHERE g.user_id=u.id) THEN 'management' ELSE u.role END AS role,
 EXISTS(SELECT 1 FROM account_suspensions a WHERE a.user_id=u.id) AS suspended,
 o.id AS order_id,o.status,f.state AS payment_state,o.created_at
 FROM users u JOIN orders o ON o.id=(SELECT j.id FROM orders j WHERE j.customer_id=u.id AND j.service_id='seller' ORDER BY j.created_at DESC,j.id DESC LIMIT 1)
 LEFT JOIN order_finance f ON f.order_id=o.id
 WHERE u.id>? ORDER BY u.id LIMIT 51`).bind(after).all()).results;
 return {items:rows.slice(0,50),next:rows.length>50?rows[49].user_id:null};
}
