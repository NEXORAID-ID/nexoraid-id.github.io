-- CANDIDATE ONLY. No production flag or migration is enabled by this file.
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
