-- Owner policy 2026-12-08: no fulfillment fee for non-joki (kind other).
-- Only future completions are affected; existing settlement rows stay immutable.
DROP TRIGGER order_settlement_after_completion;
CREATE TRIGGER order_settlement_after_completion AFTER UPDATE OF status ON orders
WHEN NEW.status<>OLD.status AND NEW.status='completed'
BEGIN
 INSERT INTO order_settlements(order_id,worker_id,kind,gross,worker_share,owner_share,created_at)
 SELECT NEW.id,NEW.assigned_to,f.kind,f.amount,
 CASE f.kind WHEN 'joki' THEN (c.base_amount*COALESCE((SELECT h.worker_percent FROM order_worker_handoffs h WHERE h.order_id=NEW.id AND h.to_worker=NEW.assigned_to ORDER BY h.id DESC LIMIT 1),60))/100 ELSE 0 END,
 f.amount-CASE f.kind WHEN 'joki' THEN (c.base_amount*COALESCE((SELECT h.worker_percent FROM order_worker_handoffs h WHERE h.order_id=NEW.id AND h.to_worker=NEW.assigned_to ORDER BY h.id DESC LIMIT 1),60))/100 ELSE 0 END,NEW.updated_at
 FROM order_finance f JOIN checkout_charge_components c ON c.order_id=f.order_id
 WHERE f.order_id=NEW.id AND f.state='paid' AND f.kind IN ('joki','other');
END;

CREATE VIEW non_joki_no_fee_v32 AS SELECT 32 AS version;
