-- WEB-115/223/251/252: candidate only; do not execute against production without approved migration rehearsal.
-- Preserve rejected evidence; authorize exactly one replacement per rejection up to a bounded lifetime ceiling.
DROP TRIGGER attachment_quota;
CREATE TRIGGER attachment_quota BEFORE INSERT ON order_attachments
WHEN (SELECT COUNT(*) FROM order_attachments WHERE order_id=NEW.order_id AND kind=NEW.kind)>=
 CASE WHEN NEW.kind='payment' AND EXISTS(SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id
 WHERE o.id=NEW.order_id AND o.customer_id=NEW.actor_id AND f.state='quoted'
 AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout'))
 THEN MIN(20,3+(SELECT COUNT(*) FROM rejected_payment_claims c WHERE c.order_id=NEW.order_id)) ELSE 3 END
BEGIN SELECT RAISE(ABORT,'attachment_quota'); END;
CREATE VIEW payment_attachment_retry_v37 AS SELECT 1 AS installed;
