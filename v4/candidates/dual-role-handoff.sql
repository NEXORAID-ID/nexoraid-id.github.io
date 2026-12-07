-- CANDIDATE ONLY. Preserve all existing handoff and settlement rows.
DROP TRIGGER order_handoff_guard;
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
  AND NOT EXISTS(SELECT 1 FROM orders b WHERE b.assigned_to=NEW.to_worker AND b.status IN ('claimed','confirmed','processing'))
  AND NOT EXISTS(SELECT 1 FROM order_worker_handoffs h WHERE h.order_id=o.id AND h.from_worker=NEW.to_worker)
  AND NOT EXISTS(SELECT 1 FROM order_ticket_links l JOIN ticket_closure_fences x ON x.guild_id=l.guild_id AND (x.channel_id=l.channel_id OR x.ticket_id=l.ticket_id) WHERE l.order_id=o.id)
  AND NEW.previous_evidence IS (SELECT evidence FROM order_work WHERE order_id=o.id AND worker_id=NEW.from_worker)
  AND NEW.previous_evidence_at IS (SELECT submitted_at FROM order_work WHERE order_id=o.id AND worker_id=NEW.from_worker)
 ) THEN RAISE(ABORT,'handoff_ineligible') END;
END;
DROP TRIGGER worker_management_active_guard;
CREATE TRIGGER worker_management_active_guard BEFORE INSERT ON management_grants
WHEN EXISTS(SELECT 1 FROM orders WHERE assigned_to=NEW.user_id AND status IN ('claimed','confirmed','processing'))
 AND NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND role='worker')
BEGIN SELECT RAISE(ABORT,'worker_has_active_orders'); END;
