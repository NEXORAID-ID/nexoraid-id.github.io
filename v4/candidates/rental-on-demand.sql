-- CANDIDATE ONLY. An explicit Owner fulfillment policy is not physical stock.
-- Never seed fictitious availability or alter existing capacity/reservations.
CREATE TABLE rental_on_demand_policy (
 service_id TEXT PRIMARY KEY CHECK(service_id IN ('cherax-rental-standard','cherax-rental-premium')),
 fulfillment_reference TEXT NOT NULL CHECK(length(trim(fulfillment_reference)) BETWEEN 4 AND 120),
 actor_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL
);
CREATE TABLE rental_on_demand_orders (
 order_id TEXT PRIMARY KEY REFERENCES orders(id), service_id TEXT NOT NULL REFERENCES rental_on_demand_policy(service_id),
 units INTEGER NOT NULL CHECK(units BETWEEN 1 AND 99), accepted_at INTEGER NOT NULL
);
CREATE TRIGGER rental_on_demand_policy_no_update BEFORE UPDATE ON rental_on_demand_policy BEGIN SELECT RAISE(ABORT,'rental_policy_immutable'); END;
CREATE TRIGGER rental_on_demand_policy_no_delete BEFORE DELETE ON rental_on_demand_policy BEGIN SELECT RAISE(ABORT,'rental_policy_immutable'); END;
CREATE TRIGGER rental_on_demand_orders_no_update BEFORE UPDATE ON rental_on_demand_orders BEGIN SELECT RAISE(ABORT,'rental_fulfillment_immutable'); END;
CREATE TRIGGER rental_on_demand_orders_no_delete BEFORE DELETE ON rental_on_demand_orders BEGIN SELECT RAISE(ABORT,'rental_fulfillment_immutable'); END;
DROP TRIGGER rental_order_capacity;
DROP TRIGGER rental_capacity_required;
DROP TRIGGER rental_reserve;
CREATE TRIGGER rental_order_capacity BEFORE INSERT ON orders
WHEN NOT EXISTS(SELECT 1 FROM rental_on_demand_policy WHERE service_id=NEW.service_id)
 AND EXISTS(SELECT 1 FROM rental_capacity WHERE service_id=NEW.service_id)
 AND NEW.quantity>(SELECT units FROM rental_capacity WHERE service_id=NEW.service_id)-(SELECT COALESCE(SUM(units),0) FROM rental_reservations WHERE service_id=NEW.service_id AND (release_at IS NULL OR release_at>unixepoch()))
BEGIN SELECT RAISE(ABORT,'rental_stock_unavailable'); END;
CREATE TRIGGER rental_capacity_required BEFORE INSERT ON orders
WHEN NEW.service_id IN ('cherax-rental-standard','cherax-rental-premium')
 AND NOT EXISTS(SELECT 1 FROM rental_on_demand_policy WHERE service_id=NEW.service_id)
 AND NOT EXISTS(SELECT 1 FROM rental_capacity WHERE service_id=NEW.service_id)
BEGIN SELECT RAISE(ABORT,'rental_stock_unavailable'); END;
CREATE TRIGGER rental_reserve AFTER INSERT ON orders
WHEN EXISTS(SELECT 1 FROM rental_capacity WHERE service_id=NEW.service_id)
 AND NOT EXISTS(SELECT 1 FROM rental_on_demand_policy WHERE service_id=NEW.service_id)
BEGIN INSERT INTO rental_reservations(order_id,service_id,units) VALUES(NEW.id,NEW.service_id,NEW.quantity); END;
CREATE TRIGGER rental_on_demand_record AFTER INSERT ON orders
WHEN EXISTS(SELECT 1 FROM rental_on_demand_policy WHERE service_id=NEW.service_id)
BEGIN INSERT INTO rental_on_demand_orders(order_id,service_id,units,accepted_at) VALUES(NEW.id,NEW.service_id,NEW.quantity,NEW.created_at); END;
CREATE TRIGGER rental_on_demand_identity_guard BEFORE UPDATE OF service_id,quantity ON orders
WHEN (NEW.service_id<>OLD.service_id OR NEW.quantity<>OLD.quantity) AND EXISTS(SELECT 1 FROM rental_on_demand_orders WHERE order_id=OLD.id)
BEGIN SELECT RAISE(ABORT,'rental_fulfillment_immutable'); END;
