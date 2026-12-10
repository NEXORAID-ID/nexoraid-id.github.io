-- WEB-246/247: rehearsal candidate only; NOT part of the applied migration chain.
-- Promote only after the exact next migration SQL passes the financial backup/restore gate.
DROP TRIGGER refund_only_before_work;
CREATE TRIGGER refund_only_before_work BEFORE INSERT ON order_refunds
WHEN NOT EXISTS(SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id
 WHERE o.id=NEW.order_id AND f.state='paid' AND f.amount=NEW.amount AND
 (o.status IN ('claimed','confirmed','processing') OR
 (o.status='requested' AND o.assigned_to IS NULL
 AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout'))))
BEGIN SELECT RAISE(ABORT,'refund_not_allowed'); END;
CREATE VIEW paid_requested_refund_v37 AS SELECT 1 AS installed;
