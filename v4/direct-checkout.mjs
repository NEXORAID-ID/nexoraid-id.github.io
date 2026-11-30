// Direct-pay invoices are persisted in the same D1 batch as checkout and outbox.
// Existing manually quoted or historical orders are deliberately not backfilled.
export const directMarker="EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout')";
export function directCheckoutEnabled(env){
 return env?.DIRECT_CHECKOUT_ENABLED==='true'&&env?.CHECKOUT_FEE_PREVIEW!=='true'&&env?.CHECKOUT_FEE_POLICY_TRIAL!=='true'&&/^\d{17,20}$/.test(env?.OWNER_DISCORD_ID||'');
}
export function directInvoiceStatements(db,{id,owner,time}){
 return [
  db.prepare(`INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at)
  SELECT o.id,o.estimate,CASE WHEN substr(o.service_id,1,4)='gta-' THEN 'joki' ELSE 'other' END,?,?
  FROM orders o WHERE o.id=? AND o.status='requested' AND o.assigned_to IS NULL
  AND o.service_id<>'seller' AND typeof(o.estimate)='integer' AND o.estimate BETWEEN 1 AND 999999999
  AND (substr(o.service_id,1,4)='gta-' OR o.estimate>=10000)
  AND EXISTS(SELECT 1 FROM users u WHERE u.id=? AND NOT EXISTS(SELECT 1 FROM account_suspensions a WHERE a.user_id=u.id))
  ON CONFLICT(order_id) DO NOTHING`).bind(owner,time,id,owner),
  db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'invoice:direct_checkout',?,? WHERE changes()=1").bind(owner,id,time)
 ];
}
// Random among eligible ON workers, excluding anyone already assigned an active job.
// Both preselection and final UPDATE must enforce the same predicate.
export const freeWorkerSQL="NOT EXISTS(SELECT 1 FROM orders busy WHERE busy.assigned_to=u.id AND busy.status IN ('claimed','confirmed','processing'))";
export const paidDirectOrLegacySQL="(NOT "+directMarker+" OR EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=o.id AND f.state='paid'))";
export function exactPaymentAmount(invoice,actual){return Number.isSafeInteger(invoice)&&invoice>0&&Number.isSafeInteger(actual)&&actual===invoice;}
