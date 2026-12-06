-- Candidate only. Preserve the primary worker role and all existing orders.
CREATE TABLE seller_program_versions(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id TEXT NOT NULL REFERENCES users(id),
 active INTEGER NOT NULL CHECK(typeof(active)='integer' AND active IN (0,1)),
 actor_id TEXT NOT NULL REFERENCES users(id),
 reference TEXT NOT NULL CHECK(length(trim(reference)) BETWEEN 4 AND 120),
 created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer' AND created_at>=0)
);
CREATE INDEX seller_program_latest ON seller_program_versions(user_id,id DESC);
CREATE TRIGGER seller_program_no_update BEFORE UPDATE ON seller_program_versions BEGIN SELECT RAISE(ABORT,'seller_program_immutable'); END;
CREATE TRIGGER seller_program_no_delete BEFORE DELETE ON seller_program_versions BEGIN SELECT RAISE(ABORT,'seller_program_immutable'); END;
