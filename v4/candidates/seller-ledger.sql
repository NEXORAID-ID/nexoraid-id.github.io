-- Isolated candidate only. No cash transfer or production authorization.
CREATE TABLE seller_earning_entries(
 order_id TEXT PRIMARY KEY REFERENCES seller_commission_reviews(order_id),
 seller_id TEXT NOT NULL REFERENCES users(id),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>=0),
 actor_id TEXT NOT NULL REFERENCES users(id),
 reference TEXT NOT NULL CHECK(length(trim(reference)) BETWEEN 4 AND 120),
 created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer' AND created_at>=0)
);
CREATE TRIGGER seller_earning_guard BEFORE INSERT ON seller_earning_entries
WHEN NOT EXISTS(SELECT 1 FROM seller_commission_reviews r JOIN seller_commission_review_ready q ON q.order_id=r.order_id WHERE r.order_id=NEW.order_id AND r.seller_id=NEW.seller_id AND r.commission=NEW.amount AND q.exact_commission=r.commission AND NEW.created_at>=r.created_at)
BEGIN SELECT RAISE(ABORT,'seller_earning_not_eligible'); END;
CREATE TRIGGER seller_earning_no_update BEFORE UPDATE ON seller_earning_entries BEGIN SELECT RAISE(ABORT,'seller_earning_immutable'); END;
CREATE TRIGGER seller_earning_no_delete BEFORE DELETE ON seller_earning_entries BEGIN SELECT RAISE(ABORT,'seller_earning_immutable'); END;
CREATE TABLE seller_payout_intents(
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL REFERENCES seller_earning_entries(order_id),
 seller_id TEXT NOT NULL REFERENCES users(id),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0),
 created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer' AND created_at>=0)
);
CREATE INDEX seller_payout_intent_order ON seller_payout_intents(order_id);
CREATE TABLE seller_payout_decisions(
 intent_id TEXT PRIMARY KEY REFERENCES seller_payout_intents(id),
 decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')),
 actor_id TEXT NOT NULL REFERENCES users(id),
 reference TEXT NOT NULL CHECK(length(trim(reference)) BETWEEN 4 AND 120),
 created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer' AND created_at>=0)
);
CREATE VIEW seller_earning_status AS
 SELECT e.*,CASE WHEN q.order_id IS NULL THEN 1 ELSE 0 END AS held,
 EXISTS(SELECT 1 FROM seller_payout_intents i LEFT JOIN seller_payout_decisions d ON d.intent_id=i.id WHERE i.order_id=e.order_id AND COALESCE(d.decision,'pending')<>'rejected') AS reserved
 FROM seller_earning_entries e LEFT JOIN seller_commission_review_ready q ON q.order_id=e.order_id;
CREATE TRIGGER seller_payout_intent_guard BEFORE INSERT ON seller_payout_intents
WHEN NOT EXISTS(SELECT 1 FROM seller_earning_status e WHERE e.order_id=NEW.order_id AND e.seller_id=NEW.seller_id AND e.amount=NEW.amount AND e.held=0 AND e.reserved=0 AND NEW.created_at>=e.created_at)
BEGIN SELECT RAISE(ABORT,'seller_payout_unavailable'); END;
CREATE TRIGGER seller_payout_decision_guard BEFORE INSERT ON seller_payout_decisions
WHEN NOT EXISTS(SELECT 1 FROM seller_payout_intents i JOIN seller_earning_status e ON e.order_id=i.order_id WHERE i.id=NEW.intent_id AND NEW.created_at>=i.created_at AND (NEW.decision='rejected' OR e.held=0))
BEGIN SELECT RAISE(ABORT,'seller_payout_held'); END;
CREATE TRIGGER seller_payout_intent_no_update BEFORE UPDATE ON seller_payout_intents BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_payout_intent_no_delete BEFORE DELETE ON seller_payout_intents BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_payout_decision_no_update BEFORE UPDATE ON seller_payout_decisions BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_payout_decision_no_delete BEFORE DELETE ON seller_payout_decisions BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;

-- Candidate data must never flow into the legacy actual-distribution ledger.
-- This is deliberately unconditional while this isolated schema is installed.
CREATE TRIGGER seller_candidate_investor_distribution_hold BEFORE INSERT ON investor_distributions
BEGIN SELECT RAISE(ABORT,'investor_candidate_hold'); END;
