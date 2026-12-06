-- Candidate only: do not apply to production without verified backup and migration review.
CREATE TABLE seller_rate_versions (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 service_id TEXT NOT NULL CHECK(length(service_id) BETWEEN 1 AND 100 AND service_id NOT LIKE 'gta-%' AND service_id<>'seller'),
 rate_bps INTEGER NOT NULL CHECK(typeof(rate_bps)='integer' AND rate_bps BETWEEN 0 AND 10000),
 actor_id TEXT NOT NULL REFERENCES users(id),
 reference TEXT NOT NULL CHECK(length(trim(reference)) BETWEEN 4 AND 120),
 created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer' AND created_at>=0)
);
CREATE INDEX seller_rate_latest ON seller_rate_versions(service_id,id DESC);
CREATE TRIGGER seller_rate_no_update BEFORE UPDATE ON seller_rate_versions BEGIN SELECT RAISE(ABORT,'seller_rate_immutable'); END;
CREATE TRIGGER seller_rate_no_delete BEFORE DELETE ON seller_rate_versions BEGIN SELECT RAISE(ABORT,'seller_rate_immutable'); END;
