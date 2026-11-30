-- Direct checkout: allow verified receipts before assignment only for new direct invoices.
-- No existing orders or financial history are backfilled.
DROP TRIGGER receipt_guard;
CREATE TRIGGER receipt_guard BEFORE INSERT ON order_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM order_finance f JOIN orders o ON o.id=f.order_id WHERE f.order_id=NEW.order_id AND ((f.state='quoted' AND (o.status IN ('claimed','confirmed','processing') OR (o.status='requested' AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout')))) OR (f.state='paid' AND o.status IN ('requested','claimed','confirmed','processing','completed')))) THEN RAISE(ABORT,'receipt_not_allowed') END;
 SELECT CASE WHEN NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
 SELECT CASE WHEN NEW.amount+COALESCE((SELECT received FROM order_payment_totals WHERE order_id=NEW.order_id),0)>999999999 THEN RAISE(ABORT,'receipt_limit') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout') AND NOT EXISTS(SELECT 1 FROM order_finance f JOIN payment_claims c ON c.order_id=f.order_id WHERE f.order_id=NEW.order_id AND f.state='quoted' AND f.quoted_by=NEW.actor_id AND NEW.amount=f.amount AND c.amount=f.amount AND EXISTS(SELECT 1 FROM order_attachments x WHERE x.order_id=f.order_id AND x.kind='payment')) THEN RAISE(ABORT,'direct_exact_owner_proof_required') END;
END;
CREATE TRIGGER direct_invoice_lock BEFORE UPDATE OF amount,kind,quoted_by ON order_finance
WHEN (OLD.amount<>NEW.amount OR OLD.kind<>NEW.kind OR OLD.quoted_by<>NEW.quoted_by) AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=OLD.order_id AND a.action='invoice:direct_checkout')
BEGIN SELECT RAISE(ABORT,'direct_invoice_locked'); END;
CREATE TRIGGER direct_payment_claim_guard BEFORE INSERT ON payment_claims
WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout')
 AND NOT EXISTS(SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id WHERE o.id=NEW.order_id AND o.customer_id=NEW.customer_id AND o.status IN ('requested','claimed','confirmed') AND f.state='quoted' AND f.amount=NEW.amount AND EXISTS(SELECT 1 FROM order_attachments x WHERE x.order_id=o.id AND x.actor_id=NEW.customer_id AND x.kind='payment'))
BEGIN SELECT RAISE(ABORT,'direct_payment_proof_required'); END;
CREATE TRIGGER direct_payment_claim_clear AFTER INSERT ON order_receipts
WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout')
BEGIN DELETE FROM payment_claims WHERE order_id=NEW.order_id AND amount=NEW.amount; END;
