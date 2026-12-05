-- Candidate only; apply to isolated D1 until backup/restore and rollout approval.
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
