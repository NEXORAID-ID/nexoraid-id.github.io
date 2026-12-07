-- Schema 30: additive product registry, inventory, images, dual-role handoffs and on-demand rental.
-- No existing orders, payments, reservations or stock rows are rewritten or seeded.
-- Stable custom SKU; new identity must not be reused after archive.
CREATE TABLE catalog_product_registry (
 service_id TEXT PRIMARY KEY CHECK(length(service_id) BETWEEN 8 AND 100 AND (service_id LIKE 'custom-%' OR service_id LIKE 'gta-custom-%')),
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 120),
 category TEXT NOT NULL CHECK(category IN ('gaming','software','mobile','accounts')),
 description TEXT NOT NULL CHECK(length(trim(description)) BETWEEN 2 AND 2000),
 kind TEXT NOT NULL CHECK(kind IN ('joki','other')),
 unit_amount INTEGER CHECK(unit_amount IS NULL OR (typeof(unit_amount)='integer' AND unit_amount BETWEEN 1 AND 999999499)),
 state TEXT NOT NULL CHECK(state IN ('draft','active','archived')),
 revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision>=1),
 actor_id TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL CHECK(updated_at>=created_at),
 CHECK((kind='joki' AND category='gaming' AND service_id LIKE 'gta-custom-%') OR (kind='other' AND service_id LIKE 'custom-%'))
);
CREATE TRIGGER catalog_product_registry_insert_guard BEFORE INSERT ON catalog_product_registry
WHEN NEW.revision<>1 OR NEW.state<>'draft' OR NEW.created_at<>NEW.updated_at
BEGIN SELECT RAISE(ABORT,'catalog_product_initial_state'); END;
CREATE TRIGGER catalog_product_registry_update_guard BEFORE UPDATE ON catalog_product_registry
WHEN NEW.service_id<>OLD.service_id OR NEW.kind<>OLD.kind OR NEW.created_at<>OLD.created_at OR NEW.updated_at<OLD.updated_at OR NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'catalog_product_revision'); END;
CREATE TRIGGER catalog_product_registry_no_delete BEFORE DELETE ON catalog_product_registry
BEGIN SELECT RAISE(ABORT,'catalog_product_archive_required'); END;
CREATE INDEX catalog_product_registry_state ON catalog_product_registry(state,service_id);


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


CREATE TABLE catalog_product_images(
 service_id TEXT PRIMARY KEY CHECK(length(service_id) BETWEEN 1 AND 100),
 revision TEXT NOT NULL UNIQUE CHECK(length(revision)=36),
 mime TEXT NOT NULL CHECK(mime IN ('image/png','image/jpeg')),
 bytes BLOB NOT NULL CHECK(typeof(bytes)='blob' AND length(bytes) BETWEEN 16 AND 524288),
 actor_id TEXT NOT NULL REFERENCES users(id),
 updated_at INTEGER NOT NULL
);
CREATE TRIGGER catalog_image_insert_budget BEFORE INSERT ON catalog_product_images
WHEN (SELECT COALESCE(SUM(length(bytes)),0) FROM catalog_product_images WHERE service_id<>NEW.service_id)+length(NEW.bytes)>16777216
BEGIN SELECT RAISE(ABORT,'catalog_image_budget'); END;
CREATE TRIGGER catalog_image_update_budget BEFORE UPDATE ON catalog_product_images
WHEN NEW.service_id<>OLD.service_id OR (SELECT COALESCE(SUM(length(bytes)),0) FROM catalog_product_images WHERE service_id<>OLD.service_id)+length(NEW.bytes)>16777216
BEGIN SELECT RAISE(ABORT,'catalog_image_budget'); END;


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


CREATE TABLE rental_on_demand_policy (
 service_id TEXT PRIMARY KEY CHECK(service_id IN ('cherax-rental-standard','cherax-rental-premium')),
 fulfillment_reference TEXT NOT NULL CHECK(length(trim(fulfillment_reference)) BETWEEN 4 AND 120),
 actor_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL,
 enabled INTEGER NOT NULL CHECK(enabled IN (0,1))
);
CREATE TABLE rental_on_demand_orders (
 order_id TEXT PRIMARY KEY REFERENCES orders(id), service_id TEXT NOT NULL CHECK(service_id IN ('cherax-rental-standard','cherax-rental-premium')),
 units INTEGER NOT NULL CHECK(units BETWEEN 1 AND 99), accepted_at INTEGER NOT NULL,
 fulfillment_reference TEXT NOT NULL CHECK(length(trim(fulfillment_reference)) BETWEEN 4 AND 120)
);
CREATE TRIGGER rental_on_demand_policy_no_update BEFORE UPDATE ON rental_on_demand_policy WHEN NEW.service_id<>OLD.service_id BEGIN SELECT RAISE(ABORT,'rental_policy_identity_immutable'); END;
CREATE TRIGGER rental_on_demand_policy_no_delete BEFORE DELETE ON rental_on_demand_policy BEGIN SELECT RAISE(ABORT,'rental_policy_immutable'); END;
CREATE TRIGGER rental_on_demand_orders_no_update BEFORE UPDATE ON rental_on_demand_orders BEGIN SELECT RAISE(ABORT,'rental_fulfillment_immutable'); END;
CREATE TRIGGER rental_on_demand_orders_no_delete BEFORE DELETE ON rental_on_demand_orders BEGIN SELECT RAISE(ABORT,'rental_fulfillment_immutable'); END;
DROP TRIGGER rental_order_capacity;
DROP TRIGGER rental_capacity_required;
DROP TRIGGER rental_reserve;
CREATE TRIGGER rental_order_capacity BEFORE INSERT ON orders
WHEN COALESCE((SELECT enabled FROM rental_on_demand_policy WHERE service_id=NEW.service_id),0)=0
 AND EXISTS(SELECT 1 FROM rental_capacity WHERE service_id=NEW.service_id)
 AND NEW.quantity>(SELECT units FROM rental_capacity WHERE service_id=NEW.service_id)-(SELECT COALESCE(SUM(units),0) FROM rental_reservations WHERE service_id=NEW.service_id AND (release_at IS NULL OR release_at>unixepoch()))
BEGIN SELECT RAISE(ABORT,'rental_stock_unavailable'); END;
CREATE TRIGGER rental_capacity_required BEFORE INSERT ON orders
WHEN NEW.service_id IN ('cherax-rental-standard','cherax-rental-premium')
 AND COALESCE((SELECT enabled FROM rental_on_demand_policy WHERE service_id=NEW.service_id),0)=0
 AND NOT EXISTS(SELECT 1 FROM rental_capacity WHERE service_id=NEW.service_id)
BEGIN SELECT RAISE(ABORT,'rental_stock_unavailable'); END;
CREATE TRIGGER rental_reserve AFTER INSERT ON orders
WHEN EXISTS(SELECT 1 FROM rental_capacity WHERE service_id=NEW.service_id)
 AND COALESCE((SELECT enabled FROM rental_on_demand_policy WHERE service_id=NEW.service_id),0)=0
BEGIN INSERT INTO rental_reservations(order_id,service_id,units) VALUES(NEW.id,NEW.service_id,NEW.quantity); END;
CREATE TRIGGER rental_on_demand_record AFTER INSERT ON orders
WHEN NEW.service_id IN ('cherax-rental-standard','cherax-rental-premium') AND COALESCE((SELECT enabled FROM rental_on_demand_policy WHERE service_id=NEW.service_id),0)=1
BEGIN INSERT INTO rental_on_demand_orders(order_id,service_id,units,accepted_at,fulfillment_reference) SELECT NEW.id,NEW.service_id,NEW.quantity,NEW.created_at,fulfillment_reference FROM rental_on_demand_policy WHERE service_id=NEW.service_id; END;
CREATE TRIGGER rental_on_demand_identity_guard BEFORE UPDATE OF service_id,quantity ON orders
WHEN (NEW.service_id<>OLD.service_id OR NEW.quantity<>OLD.quantity) AND EXISTS(SELECT 1 FROM rental_on_demand_orders WHERE order_id=OLD.id)
BEGIN SELECT RAISE(ABORT,'rental_fulfillment_immutable'); END;

