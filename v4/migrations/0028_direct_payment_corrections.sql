-- Append-only schema 28. Production application requires the independent financial backup/restore gate.
-- Correct actual mistaken transfers, not scheduled installments. Invoice remains immutable.
DROP TRIGGER receipt_guard;
CREATE TRIGGER receipt_guard BEFORE INSERT ON order_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM order_finance f JOIN orders o ON o.id=f.order_id WHERE f.order_id=NEW.order_id AND ((f.state='quoted' AND (o.status IN ('claimed','confirmed','processing') OR (o.status='requested' AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout')))) OR (f.state='paid' AND o.status IN ('requested','claimed','confirmed','processing','completed')))) THEN RAISE(ABORT,'receipt_not_allowed') END;
 SELECT CASE WHEN NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
 SELECT CASE WHEN NEW.amount+COALESCE((SELECT received FROM order_payment_totals WHERE order_id=NEW.order_id),0)>999999999 THEN RAISE(ABORT,'receipt_limit') END;
END;
-- Record consumed proof in the same transaction as the immutable receipt. A failed
-- receipt rolls this back. The API separately audits the real Owner actor.
CREATE TRIGGER direct_correction_guard_v28 BEFORE INSERT ON order_receipts
WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout')
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout') AND NOT EXISTS(SELECT 1 FROM order_finance f JOIN payment_claims c ON c.order_id=f.order_id WHERE f.order_id=NEW.order_id AND f.state='quoted' AND f.quoted_by=NEW.actor_id AND substr(NEW.reference,1,6)<>'proof:' AND c.amount=f.amount-COALESCE((SELECT received FROM order_payment_totals WHERE order_id=f.order_id),0) AND c.amount>0 AND substr(c.reference,1,6)='proof:' AND length(c.reference)=70 AND substr(c.reference,7) NOT GLOB '*[^0-9a-f]*' AND NOT EXISTS(SELECT 1 FROM audit_events p WHERE p.target_id=f.order_id AND p.action='payment:proof_consumed:'||c.reference) AND EXISTS(SELECT 1 FROM order_attachments x WHERE x.order_id=f.order_id AND x.actor_id=c.customer_id AND x.kind='payment')) THEN RAISE(ABORT,'direct_correction_proof_required') END;
 INSERT INTO audit_events(actor_id,action,target_id,created_at)
 SELECT NEW.actor_id,'payment:proof_consumed:'||c.reference,NEW.order_id,NEW.created_at
 FROM payment_claims c WHERE c.order_id=NEW.order_id;
END;
DROP TRIGGER direct_payment_claim_guard;
CREATE TRIGGER direct_payment_claim_guard BEFORE INSERT ON payment_claims
WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout')
 AND NOT EXISTS(SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id JOIN order_payment_totals p ON p.order_id=f.order_id
 WHERE o.id=NEW.order_id AND o.customer_id=NEW.customer_id AND o.status IN ('requested','claimed','confirmed')
 AND f.state='quoted' AND NEW.amount=f.amount-p.received AND NEW.amount>0
 AND substr(NEW.reference,1,6)='proof:' AND length(NEW.reference)=70 AND substr(NEW.reference,7) NOT GLOB '*[^0-9a-f]*'
 AND NOT EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='payment:proof_consumed:'||NEW.reference)
 AND EXISTS(SELECT 1 FROM order_attachments x WHERE x.order_id=o.id AND x.actor_id=NEW.customer_id AND x.kind='payment'))
BEGIN SELECT RAISE(ABORT,'direct_payment_proof_required'); END;
DROP TRIGGER direct_payment_claim_clear;
CREATE TRIGGER direct_payment_claim_clear AFTER INSERT ON order_receipts
WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout')
BEGIN DELETE FROM payment_claims WHERE order_id=NEW.order_id; END;
DROP TRIGGER receipt_refund_guard;
CREATE TRIGGER receipt_refund_guard BEFORE INSERT ON receipt_refunds BEGIN
 SELECT CASE WHEN NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
 SELECT CASE WHEN NEW.kind='overpayment' AND NOT EXISTS(SELECT 1 FROM order_payment_totals p WHERE p.order_id=NEW.order_id AND NEW.amount<=p.received-p.invoice_amount-p.excess_returned) THEN RAISE(ABORT,'refund_limit') END;
 SELECT CASE WHEN NEW.kind='partial_cancel' AND NOT EXISTS(SELECT 1 FROM order_payment_totals p JOIN orders o ON o.id=p.order_id JOIN order_finance f ON f.order_id=p.order_id WHERE p.order_id=NEW.order_id AND f.state='quoted' AND (o.status IN ('claimed','confirmed','processing') OR (o.status='requested' AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout'))) AND NOT EXISTS(SELECT 1 FROM payment_claims c WHERE c.order_id=o.id) AND p.received>0 AND NEW.amount=p.received-p.partial_returned) THEN RAISE(ABORT,'refund_limit') END;
END;

-- Enforce the new symmetric policy on new handoffs only. Historical recorded
-- handoffs and settled commissions remain immutable.
CREATE TRIGGER order_handoff_policy_v28 BEFORE INSERT ON order_worker_handoffs
WHEN EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=NEW.order_id AND f.kind='joki') AND NEW.worker_percent<>40
BEGIN SELECT RAISE(ABORT,'handoff_policy_mismatch'); END;
