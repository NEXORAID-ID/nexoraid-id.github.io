-- Candidate only. Attribution is not an earned commission or cash ledger entry.
CREATE TABLE seller_sale_attributions(
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 seller_id TEXT NOT NULL REFERENCES users(id),
 service_id TEXT NOT NULL,
 base_amount INTEGER NOT NULL CHECK(typeof(base_amount)='integer' AND base_amount BETWEEN 1 AND 999999999),
 rate_bps INTEGER NOT NULL CHECK(typeof(rate_bps)='integer' AND rate_bps BETWEEN 0 AND 10000),
 rate_revision INTEGER NOT NULL CHECK(typeof(rate_revision)='integer' AND rate_revision>=0),
 program_revision INTEGER NOT NULL CHECK(typeof(program_revision)='integer' AND program_revision>=0),
 actor_id TEXT NOT NULL REFERENCES users(id),
 reference TEXT NOT NULL CHECK(length(trim(reference)) BETWEEN 4 AND 120),
 created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer' AND created_at>=0)
);
CREATE INDEX seller_attribution_by_seller ON seller_sale_attributions(seller_id,created_at DESC,order_id);
CREATE TRIGGER seller_attribution_no_update BEFORE UPDATE ON seller_sale_attributions BEGIN SELECT RAISE(ABORT,'seller_attribution_immutable'); END;
CREATE TRIGGER seller_attribution_no_delete BEFORE DELETE ON seller_sale_attributions BEGIN SELECT RAISE(ABORT,'seller_attribution_immutable'); END;
