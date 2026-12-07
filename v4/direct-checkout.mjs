// Direct-pay invoices are persisted in the same D1 batch as checkout and outbox.
// Existing manually quoted or historical orders are deliberately not backfilled.
export const directMarker="EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout')";
export function directCheckoutEnabled(env){
 return env?.DIRECT_CHECKOUT_ENABLED==='true'&&env?.CHECKOUT_FEE_PREVIEW!=='true'&&env?.CHECKOUT_FEE_POLICY_TRIAL!=='true'&&/^\d{17,20}$/.test(env?.OWNER_DISCORD_ID||'');
}
// Immutable checkout allocation is recorded once; the audit marker is also
// readable by legacy-schema test fixtures and historical order projections.
// Fixed prices are approved for direct checkout; unpriced orders require an Owner quote.
export const supplierPreorder=id=>typeof id==='string'&&id.startsWith('digital-');
export const automaticQuoteEligibleSQL="1=1";
export const serviceFeeSQL="CASE WHEN EXISTS(SELECT 1 FROM audit_events fee WHERE fee.target_id=o.id AND fee.action='checkout:service_fee') THEN 500 ELSE 0 END";
export function allocateCheckoutFee(db,{checkoutId,owner,time}){
 return db.prepare(`INSERT INTO checkout_fee_charges(checkout_id,order_id,amount,actor_id,created_at)
 SELECT i.checkout_id,o.id,500,?,? FROM checkout_items i JOIN orders o ON o.id=i.order_id
 WHERE i.checkout_id=? ORDER BY CASE WHEN o.service_id<>'seller' AND substr(o.service_id,1,4)<>'gta-' AND typeof(o.estimate)='integer' AND o.estimate BETWEEN 9500 AND 9999 THEN -1 WHEN o.service_id<>'seller' AND typeof(o.estimate)='integer' AND o.estimate BETWEEN 1 AND 999999499 AND (substr(o.service_id,1,4)='gta-' OR o.estimate>=10000) THEN 0 ELSE 1 END,o.service_id,o.id LIMIT 1`).bind(owner,time,checkoutId);
}
export function directInvoiceStatements(db,{id,owner,time}){
 return [
  db.prepare(`INSERT INTO order_finance(order_id,amount,kind,quoted_by,quoted_at)
  SELECT o.id,o.estimate+(${serviceFeeSQL}),CASE WHEN substr(o.service_id,1,4)='gta-' THEN 'joki' ELSE 'other' END,?,?
  FROM orders o WHERE o.id=? AND o.status='requested' AND o.assigned_to IS NULL
  AND ${automaticQuoteEligibleSQL} AND o.service_id<>'seller' AND typeof(o.estimate)='integer' AND o.estimate BETWEEN 1 AND 999999499
  AND (substr(o.service_id,1,4)='gta-' OR o.estimate+(${serviceFeeSQL})>=10000)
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
