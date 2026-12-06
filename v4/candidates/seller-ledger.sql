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
-- Refund journal is derived from immutable completed refund events. Principal
-- first, matching checkout_charge_ledger. Overpayment refunds do not change sales.
-- Recompute cumulative entitlement to avoid per-refund rounding drift.
CREATE VIEW seller_refund_adjustments AS
 WITH ordered AS (
  SELECT r.id AS refund_id,r.order_id,r.created_at,MAX(r.created_at,e.created_at) AS recognized_at,r.amount,e.seller_id,e.amount AS original_commission,
   a.base_amount,a.rate_bps,
   SUM(r.amount) OVER(PARTITION BY r.order_id ORDER BY r.created_at,r.id ROWS UNBOUNDED PRECEDING) AS cumulative_refund
  FROM completed_refunds r JOIN seller_earning_entries e ON e.order_id=r.order_id
  JOIN seller_sale_attributions a ON a.order_id=e.order_id
 )
 SELECT refund_id,order_id,seller_id,created_at,recognized_at,amount AS refund_amount,
  MIN(base_amount,cumulative_refund) AS cumulative_principal_refund,
  (MAX(0,base_amount-cumulative_refund)*rate_bps+5000)/10000 AS retained_commission,
  (MAX(0,base_amount-(cumulative_refund-amount))*rate_bps+5000)/10000
   -(MAX(0,base_amount-cumulative_refund)*rate_bps+5000)/10000 AS reduction
 FROM ordered;
CREATE VIEW seller_earning_status AS
 SELECT e.*,COALESCE((SELECT SUM(x.reduction) FROM seller_refund_adjustments x WHERE x.order_id=e.order_id),0) AS refund_reduction,
 e.amount-COALESCE((SELECT SUM(x.reduction) FROM seller_refund_adjustments x WHERE x.order_id=e.order_id),0) AS net_commission,
 CASE WHEN q.order_id IS NULL OR q.refund_review=1 THEN 1 ELSE 0 END AS held,
 EXISTS(SELECT 1 FROM seller_payout_intents i LEFT JOIN seller_payout_decisions d ON d.intent_id=i.id WHERE i.order_id=e.order_id AND COALESCE(d.decision,'pending')<>'rejected') AS reserved
 FROM seller_earning_entries e LEFT JOIN seller_commission_review_ready q ON q.order_id=e.order_id;
-- A permanent per-order consumption marker lives in the base schema, so
-- disabling the optional synthetic-transfer feature never reopens a paid order.
CREATE TABLE seller_payout_consumed(
 order_id TEXT PRIMARY KEY REFERENCES seller_earning_entries(order_id),
 intent_id TEXT NOT NULL UNIQUE REFERENCES seller_payout_intents(id),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0)
);
CREATE TRIGGER seller_payout_consumed_no_update BEFORE UPDATE ON seller_payout_consumed BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_payout_consumed_no_delete BEFORE DELETE ON seller_payout_consumed BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE VIEW seller_payout_balance AS
 WITH eligible AS (
  SELECT e.*,CASE WHEN v.order_id IS NOT NULL AND v.status='completed' AND v.payment_state='paid'
   AND v.invoice_base=v.base_amount AND v.actual_receipts-COALESCE((SELECT SUM(r.amount) FROM receipt_refunds r WHERE r.order_id=e.order_id AND r.kind='overpayment'),0)=v.invoice_amount
   AND v.payment_claim=0 AND v.settled_gross=v.invoice_amount
   AND NOT EXISTS(SELECT 1 FROM order_refunds r WHERE r.order_id=e.order_id)
   AND NOT EXISTS(SELECT 1 FROM receipt_refunds r WHERE r.order_id=e.order_id AND r.kind='partial_cancel')
   THEN 1 ELSE 0 END AS facts_valid,
   EXISTS(SELECT 1 FROM seller_payout_consumed c WHERE c.order_id=e.order_id) AS consumed
  FROM seller_earning_status e LEFT JOIN seller_commission_review_source v ON v.order_id=e.order_id
 )
 SELECT e.*,CASE WHEN facts_valid=1 AND consumed=0 THEN net_commission ELSE 0 END AS payable_amount,
 EXISTS(SELECT 1 FROM seller_payout_intents i LEFT JOIN seller_payout_decisions d ON d.intent_id=i.id
 WHERE i.order_id=e.order_id AND i.amount=e.net_commission AND i.amount>0 AND COALESCE(d.decision,'pending')<>'rejected'
 AND e.facts_valid=1 AND e.consumed=0) AS current_reserved
 FROM eligible e;
CREATE TRIGGER seller_payout_intent_guard BEFORE INSERT ON seller_payout_intents
WHEN NOT EXISTS(SELECT 1 FROM seller_payout_balance e WHERE e.order_id=NEW.order_id AND e.seller_id=NEW.seller_id AND e.payable_amount=NEW.amount AND e.payable_amount>0 AND e.current_reserved=0 AND NEW.created_at>=e.created_at)
BEGIN SELECT RAISE(ABORT,'seller_payout_unavailable'); END;
CREATE TRIGGER seller_payout_decision_guard BEFORE INSERT ON seller_payout_decisions
WHEN NOT EXISTS(SELECT 1 FROM seller_payout_intents i JOIN seller_payout_balance e ON e.order_id=i.order_id WHERE i.id=NEW.intent_id AND NEW.created_at>=i.created_at AND (NEW.decision='rejected' OR (e.payable_amount=i.amount AND e.payable_amount>0)))
BEGIN SELECT RAISE(ABORT,'seller_payout_held'); END;
CREATE TRIGGER seller_payout_intent_no_update BEFORE UPDATE ON seller_payout_intents BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_payout_intent_no_delete BEFORE DELETE ON seller_payout_intents BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_payout_decision_no_update BEFORE UPDATE ON seller_payout_decisions BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_payout_decision_no_delete BEFORE DELETE ON seller_payout_decisions BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;

-- Candidate data must never flow into the legacy actual-distribution ledger.
-- This is deliberately unconditional while this isolated schema is installed.
CREATE TRIGGER seller_candidate_investor_distribution_hold BEFORE INSERT ON investor_distributions
BEGIN SELECT RAISE(ABORT,'investor_candidate_hold'); END;
