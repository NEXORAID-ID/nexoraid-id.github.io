-- ISOLATED CANDIDATE ONLY. Not a production migration.
-- All group members must have immutable direct invoices and a proof associated
-- with the exact group. No partial or mixed-quote checkout is payable here.
CREATE TABLE checkout_group_receipts (
 checkout_id TEXT PRIMARY KEY REFERENCES checkout_groups(id),
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 4999999995),
 reference TEXT NOT NULL UNIQUE CHECK(length(reference) BETWEEN 4 AND 80 AND reference=trim(reference) AND lower(substr(reference,1,4))<>'grp:'),
 actor_id TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL
);
CREATE TRIGGER group_receipt_guard BEFORE INSERT ON checkout_group_receipts BEGIN
 SELECT CASE WHEN NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=NEW.reference) THEN RAISE(ABORT,'cash_reference_conflict') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM checkout_groups g WHERE g.id=NEW.checkout_id AND g.item_count BETWEEN 2 AND 5
 AND g.item_count=(SELECT COUNT(*) FROM checkout_items WHERE checkout_id=g.id)
 AND NEW.amount=(SELECT SUM(f.amount) FROM checkout_items i JOIN order_finance f ON f.order_id=i.order_id WHERE i.checkout_id=g.id)
 AND NOT EXISTS(SELECT 1 FROM checkout_items i JOIN orders o ON o.id=i.order_id LEFT JOIN order_finance f ON f.order_id=o.id LEFT JOIN payment_claims c ON c.order_id=o.id
 WHERE i.checkout_id=g.id AND (o.customer_id<>g.customer_id OR o.status NOT IN ('requested','claimed','confirmed') OR f.order_id IS NULL OR f.state<>'quoted' OR f.quoted_by<>NEW.actor_id OR c.order_id IS NULL OR c.customer_id<>g.customer_id OR c.amount<>f.amount OR c.reference<>'checkout-proof:'||g.id OR EXISTS(SELECT 1 FROM order_receipts r WHERE r.order_id=o.id) OR NOT EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout') OR NOT EXISTS(SELECT 1 FROM order_attachments p WHERE p.order_id=o.id AND p.actor_id=g.customer_id AND p.kind='payment'))))
 THEN RAISE(ABORT,'group_payment_not_eligible') END;
END;
CREATE TRIGGER group_receipt_apply AFTER INSERT ON checkout_group_receipts BEGIN
 INSERT INTO order_receipts(id,order_id,amount,reference,actor_id,created_at)
 SELECT lower(hex(randomblob(16))),i.order_id,f.amount,'grp:'||NEW.checkout_id||':'||i.order_id,NEW.actor_id,NEW.created_at
 FROM checkout_items i JOIN order_finance f ON f.order_id=i.order_id WHERE i.checkout_id=NEW.checkout_id;
END;
CREATE TRIGGER group_receipt_no_update BEFORE UPDATE ON checkout_group_receipts BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER group_receipt_no_delete BEFORE DELETE ON checkout_group_receipts BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
-- A claim explicitly prepared for group payment may not be verified through
-- the single-order receipt path. Internal allocation references are reserved.
CREATE TRIGGER group_receipt_allocation_guard BEFORE INSERT ON order_receipts
WHEN lower(substr(NEW.reference,1,4))='grp:' OR EXISTS(SELECT 1 FROM payment_claims WHERE order_id=NEW.order_id AND reference LIKE 'checkout-proof:%')
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM checkout_items i JOIN checkout_group_receipts g ON g.checkout_id=i.checkout_id JOIN order_finance f ON f.order_id=i.order_id WHERE i.order_id=NEW.order_id AND NEW.reference='grp:'||g.checkout_id||':'||i.order_id AND NEW.amount=f.amount AND NEW.actor_id=g.actor_id AND NEW.created_at=g.created_at) THEN RAISE(ABORT,'group_allocation_required') END;
END;
-- Order receipts remain available to settlements/refunds. Only the cash view
-- aggregates a group into one bank receipt. Never infer from prefix alone.
DROP VIEW cash_receipt_movements;
CREATE VIEW cash_receipt_movements AS
 SELECT 'receipt:'||r.id AS id,'payment' AS kind,r.amount AS delta,r.reference,r.created_at AS event_at FROM order_receipts r
 WHERE NOT EXISTS(SELECT 1 FROM checkout_items i JOIN checkout_group_receipts g ON g.checkout_id=i.checkout_id WHERE i.order_id=r.order_id AND r.reference='grp:'||g.checkout_id||':'||i.order_id)
 UNION ALL SELECT 'checkout-receipt:'||checkout_id,'payment',amount,reference,created_at FROM checkout_group_receipts
 UNION ALL SELECT 'receipt-refund:'||id,'refund',-amount,reference,created_at FROM receipt_refunds;
