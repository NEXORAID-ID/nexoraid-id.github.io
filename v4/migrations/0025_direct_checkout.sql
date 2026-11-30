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

-- One immutable fee anchor per new checkout; no historic checkout backfill.
CREATE TABLE checkout_fee_charges (
 checkout_id TEXT PRIMARY KEY REFERENCES checkout_groups(id),
 order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
 amount INTEGER NOT NULL CHECK(amount=500),
 actor_id TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL
);
CREATE TRIGGER checkout_charge_guard BEFORE INSERT ON checkout_fee_charges
WHEN NOT EXISTS(SELECT 1 FROM checkout_items i JOIN checkout_groups g ON g.id=i.checkout_id JOIN orders o ON o.id=i.order_id WHERE i.checkout_id=NEW.checkout_id AND o.id=NEW.order_id AND o.customer_id=g.customer_id AND o.status='requested')
 OR EXISTS(SELECT 1 FROM checkout_items i JOIN order_finance f ON f.order_id=i.order_id WHERE i.checkout_id=NEW.checkout_id)
BEGIN SELECT RAISE(ABORT,'checkout_charge_invalid'); END;
CREATE TRIGGER checkout_charge_audit AFTER INSERT ON checkout_fee_charges
BEGIN INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(NEW.actor_id,'checkout:service_fee',NEW.order_id,NEW.created_at); END;
CREATE TRIGGER checkout_charge_no_update BEFORE UPDATE ON checkout_fee_charges BEGIN SELECT RAISE(ABORT,'checkout_charge_immutable'); END;
CREATE TRIGGER checkout_charge_no_delete BEFORE DELETE ON checkout_fee_charges BEGIN SELECT RAISE(ABORT,'checkout_charge_immutable'); END;
CREATE VIEW checkout_charge_components AS
SELECT f.order_id,f.amount-COALESCE(c.amount,0) AS base_amount,COALESCE(c.amount,0) AS service_fee,f.amount
FROM order_finance f LEFT JOIN checkout_fee_charges c ON c.order_id=f.order_id;
CREATE VIEW checkout_charge_ledger AS
SELECT c.*,MIN(c.base_amount,p.received) AS base_received,MAX(0,MIN(c.amount,p.received)-c.base_amount) AS fee_received,
 MAX(0,COALESCE((SELECT amount FROM order_refunds WHERE order_id=c.order_id),0)+COALESCE((SELECT SUM(amount) FROM completed_refunds WHERE order_id=c.order_id),0)+p.partial_returned-c.base_amount) AS fee_refunded
FROM checkout_charge_components c JOIN order_payment_totals p ON p.order_id=c.order_id;
DROP TRIGGER order_settlement_after_completion;
CREATE TRIGGER order_settlement_after_completion AFTER UPDATE OF status ON orders
WHEN NEW.status<>OLD.status AND NEW.status='completed'
BEGIN
 INSERT INTO order_settlements(order_id,worker_id,kind,gross,worker_share,owner_share,created_at)
 SELECT NEW.id,NEW.assigned_to,f.kind,f.amount,
 CASE f.kind WHEN 'joki' THEN (c.base_amount*60)/100 ELSE MIN(10000,c.base_amount) END,
 f.amount-CASE f.kind WHEN 'joki' THEN (c.base_amount*60)/100 ELSE MIN(10000,c.base_amount) END,NEW.updated_at
 FROM order_finance f JOIN checkout_charge_components c ON c.order_id=f.order_id
 WHERE f.order_id=NEW.id AND f.state='paid' AND f.kind IN ('joki','other');
END;
CREATE TRIGGER checkout_charge_seller_guard BEFORE INSERT ON seller_order_fees
WHEN NEW.amount>(SELECT base_amount FROM checkout_charge_components WHERE order_id=NEW.order_id)
BEGIN SELECT RAISE(ABORT,'seller_fee_exceeds_base'); END;
CREATE TRIGGER checkout_charge_invoice_guard BEFORE INSERT ON order_finance
WHEN EXISTS(SELECT 1 FROM checkout_fee_charges WHERE order_id=NEW.order_id)
AND NEW.amount-500<CASE WHEN NEW.kind='other' THEN 10000 ELSE 1 END
BEGIN SELECT RAISE(ABORT,'checkout_charge_base_invalid'); END;
CREATE TRIGGER checkout_charge_invoice_update_guard BEFORE UPDATE OF amount,kind ON order_finance
WHEN EXISTS(SELECT 1 FROM checkout_fee_charges WHERE order_id=NEW.order_id)
AND (NEW.amount-500<CASE WHEN NEW.kind='other' THEN 10000 ELSE 1 END OR EXISTS(SELECT 1 FROM seller_order_fees WHERE order_id=NEW.order_id AND amount>NEW.amount-500))
BEGIN SELECT RAISE(ABORT,'checkout_charge_base_invalid'); END;
