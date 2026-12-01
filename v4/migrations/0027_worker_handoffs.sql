-- Owner-authorized handoffs. No historical order or settlement backfill.
CREATE TABLE order_worker_handoffs (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 order_id TEXT NOT NULL REFERENCES orders(id),
 from_worker TEXT NOT NULL REFERENCES users(id),
 to_worker TEXT NOT NULL REFERENCES users(id),
 actor_id TEXT NOT NULL REFERENCES users(id),
 worker_percent INTEGER NOT NULL CHECK(worker_percent IN (40,60)),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 10 AND 300),
 previous_evidence TEXT,
 previous_evidence_at INTEGER,
 created_at INTEGER NOT NULL,
 UNIQUE(order_id,from_worker),
 CHECK(from_worker<>to_worker AND actor_id<>from_worker AND actor_id<>to_worker),
 CHECK((previous_evidence IS NULL)=(previous_evidence_at IS NULL))
);
CREATE INDEX order_handoff_latest ON order_worker_handoffs(order_id,id DESC);
CREATE TRIGGER order_handoff_guard BEFORE INSERT ON order_worker_handoffs BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id
  JOIN users u ON u.id=NEW.to_worker JOIN worker_presence p ON p.worker_id=u.id
  WHERE o.id=NEW.order_id AND o.assigned_to=NEW.from_worker
  AND o.status IN ('claimed','confirmed','processing') AND f.state='paid'
  AND o.customer_id NOT IN (NEW.to_worker,NEW.actor_id)
  AND (NEW.worker_percent=60 OR f.kind='joki')
  AND u.role='worker' AND p.available=1 AND p.updated_at>NEW.created_at-14400 AND p.updated_at<=NEW.created_at
  AND NOT EXISTS(SELECT 1 FROM account_suspensions WHERE user_id IN (NEW.actor_id,NEW.to_worker))
  AND NOT EXISTS(SELECT 1 FROM management_grants WHERE user_id=NEW.to_worker)
  AND NOT EXISTS(SELECT 1 FROM orders b WHERE b.assigned_to=NEW.to_worker AND b.status IN ('claimed','confirmed','processing'))
  AND NOT EXISTS(SELECT 1 FROM order_worker_handoffs h WHERE h.order_id=o.id AND h.from_worker=NEW.to_worker)
  AND NOT EXISTS(SELECT 1 FROM order_ticket_links l JOIN ticket_closure_fences x ON x.guild_id=l.guild_id AND (x.channel_id=l.channel_id OR x.ticket_id=l.ticket_id) WHERE l.order_id=o.id)
  AND NEW.previous_evidence IS (SELECT evidence FROM order_work WHERE order_id=o.id AND worker_id=NEW.from_worker)
  AND NEW.previous_evidence_at IS (SELECT submitted_at FROM order_work WHERE order_id=o.id AND worker_id=NEW.from_worker)
 ) THEN RAISE(ABORT,'handoff_ineligible') END;
END;
CREATE TRIGGER order_handoff_apply AFTER INSERT ON order_worker_handoffs BEGIN
 UPDATE orders SET assigned_to=NEW.to_worker,updated_at=NEW.created_at WHERE id=NEW.order_id AND assigned_to=NEW.from_worker;
 INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(NEW.actor_id,'order:handoff',NEW.order_id,NEW.created_at);
END;
CREATE TRIGGER order_handoff_no_update BEFORE UPDATE ON order_worker_handoffs BEGIN SELECT RAISE(ABORT,'handoff_immutable'); END;
CREATE TRIGGER order_handoff_no_delete BEFORE DELETE ON order_worker_handoffs BEGIN SELECT RAISE(ABORT,'handoff_immutable'); END;
CREATE TRIGGER order_handoff_assignment_guard BEFORE UPDATE OF assigned_to ON orders
WHEN OLD.assigned_to IS NOT NEW.assigned_to AND EXISTS(SELECT 1 FROM order_worker_handoffs WHERE order_id=OLD.id)
AND NOT EXISTS(SELECT 1 FROM order_worker_handoffs h WHERE h.id=(SELECT MAX(id) FROM order_worker_handoffs WHERE order_id=OLD.id) AND h.from_worker=OLD.assigned_to AND h.to_worker=NEW.assigned_to)
BEGIN SELECT RAISE(ABORT,'handoff_assignment_locked'); END;
DROP TRIGGER order_settlement_after_completion;
CREATE TRIGGER order_settlement_after_completion AFTER UPDATE OF status ON orders
WHEN NEW.status<>OLD.status AND NEW.status='completed'
BEGIN
 INSERT INTO order_settlements(order_id,worker_id,kind,gross,worker_share,owner_share,created_at)
 SELECT NEW.id,NEW.assigned_to,f.kind,f.amount,
 CASE f.kind WHEN 'joki' THEN (c.base_amount*COALESCE((SELECT h.worker_percent FROM order_worker_handoffs h WHERE h.order_id=NEW.id AND h.to_worker=NEW.assigned_to ORDER BY h.id DESC LIMIT 1),60))/100 ELSE MIN(10000,c.base_amount) END,
 f.amount-CASE f.kind WHEN 'joki' THEN (c.base_amount*COALESCE((SELECT h.worker_percent FROM order_worker_handoffs h WHERE h.order_id=NEW.id AND h.to_worker=NEW.assigned_to ORDER BY h.id DESC LIMIT 1),60))/100 ELSE MIN(10000,c.base_amount) END,NEW.updated_at
 FROM order_finance f JOIN checkout_charge_components c ON c.order_id=f.order_id
 WHERE f.order_id=NEW.id AND f.state='paid' AND f.kind IN ('joki','other');
END;
