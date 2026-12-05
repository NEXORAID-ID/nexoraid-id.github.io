-- CANDIDATE ONLY: do not move into migrations/ until exact-schema and cutover gates pass.
-- One finite pool per canonical non-rental SKU. No rows seeded; untracked services keep existing policy.
-- On-hand includes currently reserved units. Completion consumes units; cancellation releases them.
CREATE TABLE catalog_inventory (
 service_id TEXT PRIMARY KEY CHECK(length(service_id) BETWEEN 1 AND 100 AND service_id NOT IN ('cherax-rental-standard','cherax-rental-premium')),
 on_hand INTEGER NOT NULL CHECK(typeof(on_hand)='integer' AND on_hand BETWEEN 0 AND 1000000),
 reference TEXT NOT NULL CHECK(length(trim(reference)) BETWEEN 4 AND 120),
 actor_id TEXT NOT NULL REFERENCES users(id), updated_at INTEGER NOT NULL
);
CREATE INDEX catalog_inventory_active_orders ON orders(service_id,status);
CREATE VIEW catalog_inventory_availability AS
SELECT i.service_id,i.on_hand,COALESCE(SUM(o.quantity),0) AS reserved,i.on_hand-COALESCE(SUM(o.quantity),0) AS available
FROM catalog_inventory i LEFT JOIN orders o ON o.service_id=i.service_id AND o.status IN ('requested','claimed','confirmed','processing')
GROUP BY i.service_id,i.on_hand;
CREATE TRIGGER catalog_inventory_insert_guard BEFORE INSERT ON catalog_inventory
WHEN NEW.on_hand<(SELECT COALESCE(SUM(quantity),0) FROM orders WHERE service_id=NEW.service_id AND status IN ('requested','claimed','confirmed','processing'))
BEGIN SELECT RAISE(ABORT,'catalog_stock_below_reserved'); END;
CREATE TRIGGER catalog_inventory_update_guard BEFORE UPDATE ON catalog_inventory
WHEN NEW.service_id<>OLD.service_id OR NEW.on_hand<(SELECT COALESCE(SUM(quantity),0) FROM orders WHERE service_id=OLD.service_id AND status IN ('requested','claimed','confirmed','processing'))
BEGIN SELECT RAISE(ABORT,'catalog_stock_below_reserved'); END;
CREATE TRIGGER catalog_inventory_no_delete BEFORE DELETE ON catalog_inventory
BEGIN SELECT RAISE(ABORT,'catalog_stock_tracking_immutable'); END;
CREATE TRIGGER catalog_inventory_order_guard BEFORE INSERT ON orders
WHEN EXISTS(SELECT 1 FROM catalog_inventory_availability WHERE service_id=NEW.service_id AND available<NEW.quantity)
BEGIN SELECT RAISE(ABORT,'catalog_stock_unavailable'); END;
CREATE TRIGGER catalog_inventory_order_identity_guard BEFORE UPDATE OF service_id,quantity ON orders
WHEN (NEW.service_id<>OLD.service_id OR NEW.quantity<>OLD.quantity) AND EXISTS(SELECT 1 FROM catalog_inventory WHERE service_id IN (OLD.service_id,NEW.service_id))
BEGIN SELECT RAISE(ABORT,'catalog_stock_order_identity_immutable'); END;
CREATE TRIGGER catalog_inventory_terminal_guard BEFORE UPDATE OF status ON orders
WHEN OLD.status IN ('completed','cancelled') AND NEW.status<>OLD.status AND EXISTS(SELECT 1 FROM catalog_inventory WHERE service_id=OLD.service_id)
BEGIN SELECT RAISE(ABORT,'catalog_stock_terminal_immutable'); END;
CREATE TRIGGER catalog_inventory_consume AFTER UPDATE OF status ON orders
WHEN OLD.status IN ('requested','claimed','confirmed','processing') AND NEW.status='completed'
BEGIN UPDATE catalog_inventory SET on_hand=on_hand-NEW.quantity WHERE service_id=NEW.service_id; END;
