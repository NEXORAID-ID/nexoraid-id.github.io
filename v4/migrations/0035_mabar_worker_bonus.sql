-- Owner policy: Rp500 belongs to NEXORAID, full Mabar bonus to assigned worker.
-- Schema 35; production application requires the existing financial migration gate.
-- No historical backfill, no rewriting settlement receipts.
CREATE TABLE order_mabar_bonuses (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 heist_runs INTEGER NOT NULL CHECK(typeof(heist_runs)='integer' AND heist_runs BETWEEN 1 AND 14850),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount=(heist_runs/10)*5000)
);
CREATE TRIGGER mabar_bonus_insert_guard BEFORE INSERT ON order_mabar_bonuses
WHEN NOT EXISTS(SELECT 1 FROM orders o WHERE o.id=NEW.order_id AND o.service_id IN ('gta-heist-mabar-1','gta-heist-mabar-5','gta-heist-mabar-10','gta-heist-mabar-20','gta-heist-mabar-30','gta-heist-mabar-40','gta-heist-mabar-50','gta-heist-mabar-80','gta-heist-mabar-100','gta-heist-mabar-120','gta-heist-mabar-150') AND NEW.heist_runs=CAST(substr(o.service_id,length('gta-heist-mabar-')+1) AS INTEGER)*o.quantity AND NOT EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=o.id))
BEGIN SELECT RAISE(ABORT,'mabar_bonus_invalid'); END;
CREATE TRIGGER mabar_bonus_snapshot AFTER INSERT ON orders
WHEN NEW.service_id IN ('gta-heist-mabar-1','gta-heist-mabar-5','gta-heist-mabar-10','gta-heist-mabar-20','gta-heist-mabar-30','gta-heist-mabar-40','gta-heist-mabar-50','gta-heist-mabar-80','gta-heist-mabar-100','gta-heist-mabar-120','gta-heist-mabar-150')
BEGIN
 INSERT INTO order_mabar_bonuses(order_id,heist_runs,amount)
 VALUES(NEW.id,CAST(substr(NEW.service_id,length('gta-heist-mabar-')+1) AS INTEGER)*NEW.quantity,(CAST(substr(NEW.service_id,length('gta-heist-mabar-')+1) AS INTEGER)*NEW.quantity/10)*5000);
END;
CREATE TRIGGER mabar_bonus_no_update BEFORE UPDATE ON order_mabar_bonuses BEGIN SELECT RAISE(ABORT,'mabar_bonus_immutable'); END;
CREATE TRIGGER mabar_bonus_no_delete BEFORE DELETE ON order_mabar_bonuses BEGIN SELECT RAISE(ABORT,'mabar_bonus_immutable'); END;
CREATE TRIGGER mabar_bonus_identity_guard BEFORE UPDATE OF service_id,quantity ON orders
WHEN EXISTS(SELECT 1 FROM order_mabar_bonuses WHERE order_id=OLD.id) AND (NEW.service_id<>OLD.service_id OR NEW.quantity<>OLD.quantity)
BEGIN SELECT RAISE(ABORT,'mabar_bonus_immutable'); END;
CREATE TRIGGER mabar_bonus_invoice_guard BEFORE INSERT ON order_finance
WHEN EXISTS(SELECT 1 FROM order_mabar_bonuses m WHERE m.order_id=NEW.order_id AND (NEW.kind<>'joki' OR NEW.amount-COALESCE((SELECT amount FROM checkout_fee_charges WHERE order_id=NEW.order_id),0)<=m.amount))
BEGIN SELECT RAISE(ABORT,'mabar_bonus_invalid'); END;
CREATE TRIGGER mabar_bonus_invoice_update_guard BEFORE UPDATE OF amount,kind ON order_finance
WHEN EXISTS(SELECT 1 FROM order_mabar_bonuses m WHERE m.order_id=NEW.order_id AND (NEW.kind<>'joki' OR NEW.amount-COALESCE((SELECT amount FROM checkout_fee_charges WHERE order_id=NEW.order_id),0)<=m.amount))
BEGIN SELECT RAISE(ABORT,'mabar_bonus_invalid'); END;
DROP TRIGGER order_settlement_after_completion;
CREATE TRIGGER order_settlement_after_completion AFTER UPDATE OF status ON orders
WHEN NEW.status<>OLD.status AND NEW.status='completed'
BEGIN
 INSERT INTO order_settlements(order_id,worker_id,kind,gross,worker_share,owner_share,created_at)
 SELECT NEW.id,NEW.assigned_to,f.kind,f.amount,
 CASE f.kind WHEN 'joki' THEN COALESCE(m.amount,0)+((c.base_amount-COALESCE(m.amount,0))*COALESCE((SELECT h.worker_percent FROM order_worker_handoffs h WHERE h.order_id=NEW.id AND h.to_worker=NEW.assigned_to ORDER BY h.id DESC LIMIT 1),60)+CASE WHEN m.order_id IS NOT NULL THEN 50 ELSE 0 END)/100 ELSE 0 END,
 f.amount-CASE f.kind WHEN 'joki' THEN COALESCE(m.amount,0)+((c.base_amount-COALESCE(m.amount,0))*COALESCE((SELECT h.worker_percent FROM order_worker_handoffs h WHERE h.order_id=NEW.id AND h.to_worker=NEW.assigned_to ORDER BY h.id DESC LIMIT 1),60)+CASE WHEN m.order_id IS NOT NULL THEN 50 ELSE 0 END)/100 ELSE 0 END,NEW.updated_at
 FROM order_finance f JOIN checkout_charge_components c ON c.order_id=f.order_id LEFT JOIN order_mabar_bonuses m ON m.order_id=f.order_id
 WHERE f.order_id=NEW.id AND f.state='paid' AND f.kind IN ('joki','other');
END;
CREATE VIEW mabar_bonus_policy_v35 AS SELECT 35 AS version;
