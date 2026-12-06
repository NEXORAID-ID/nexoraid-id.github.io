-- Proposed migration 0029: Seller finance with manual external receipt mode.
-- NOT in v4/migrations: no production execution until schema-28 target receipt,
-- backup/upgrade and cutover gates have been reconciled. No simulation tables.
-- Preserve original investor hold; do not authorize distribution from this bundle.

-- BEGIN seller-rates.sql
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
-- END seller-rates.sql

-- BEGIN seller-program.sql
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
-- END seller-program.sql

-- BEGIN seller-attribution.sql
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

-- Defense in depth: the API additionally verifies Discord membership, Owner
-- authorization, and the actual eligible catalog. SQL enforces persisted facts.
CREATE TRIGGER seller_attribution_insert_guard BEFORE INSERT ON seller_sale_attributions
WHEN NOT EXISTS(
 SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id
 JOIN checkout_charge_components c ON c.order_id=o.id
 JOIN users u ON u.id=NEW.seller_id
 WHERE o.id=NEW.order_id AND o.customer_id<>NEW.seller_id AND o.service_id=NEW.service_id
 AND o.service_id NOT LIKE 'gta-%' AND o.service_id<>'seller'
 AND o.status IN ('requested','claimed','confirmed') AND f.kind='other' AND f.state='quoted'
 AND c.base_amount=o.estimate AND c.base_amount=NEW.base_amount
 AND NEW.created_at>=o.created_at AND NEW.created_at>=f.quoted_at
 AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout' AND a.created_at<=NEW.created_at)
 AND NOT EXISTS(SELECT 1 FROM order_receipts r WHERE r.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM payment_claims r WHERE r.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM order_refunds r WHERE r.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM completed_refunds r WHERE r.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM receipt_refunds r WHERE r.order_id=o.id)
 AND u.role IN ('seller','worker') AND NEW.created_at>=u.created_at
 AND NOT EXISTS(SELECT 1 FROM management_grants g WHERE g.user_id=u.id)
 AND NOT EXISTS(SELECT 1 FROM account_suspensions s WHERE s.user_id=u.id)
 AND NEW.program_revision=COALESCE((SELECT MAX(id) FROM seller_program_versions WHERE user_id=u.id),0)
 AND COALESCE((SELECT active FROM seller_program_versions WHERE user_id=u.id ORDER BY id DESC LIMIT 1),CASE WHEN u.role='seller' THEN 1 ELSE 0 END)=1
 AND NEW.created_at>=COALESCE((SELECT created_at FROM seller_program_versions WHERE user_id=u.id ORDER BY id DESC LIMIT 1),0)
 AND NEW.rate_revision=COALESCE((SELECT MAX(id) FROM seller_rate_versions WHERE service_id=o.service_id),0)
 AND NEW.rate_bps=COALESCE((SELECT rate_bps FROM seller_rate_versions WHERE service_id=o.service_id ORDER BY id DESC LIMIT 1),500)
 AND NEW.created_at>=COALESCE((SELECT created_at FROM seller_rate_versions WHERE service_id=o.service_id ORDER BY id DESC LIMIT 1),0)
)
BEGIN SELECT RAISE(ABORT,'seller_attribution_not_eligible'); END;
-- END seller-attribution.sql

-- BEGIN seller-commission-review.sql
-- Candidate only. Reviewed amounts are NOT earned, payable or cash movements.
CREATE VIEW seller_commission_review_source AS
 SELECT a.order_id,a.seller_id,a.service_id,a.base_amount,a.rate_bps,a.rate_revision,a.program_revision,a.created_at AS attributed_at,
 o.status,f.state AS payment_state,f.amount AS invoice_amount,
 c.base_amount AS invoice_base,c.service_fee,
 COALESCE((SELECT SUM(r.amount) FROM order_receipts r WHERE r.order_id=a.order_id),0) AS actual_receipts,
 CASE WHEN EXISTS(SELECT 1 FROM order_refunds x WHERE x.order_id=a.order_id)
 OR EXISTS(SELECT 1 FROM completed_refunds x WHERE x.order_id=a.order_id)
 OR EXISTS(SELECT 1 FROM receipt_refunds x WHERE x.order_id=a.order_id) THEN 1 ELSE 0 END AS refund_review,
 EXISTS(SELECT 1 FROM payment_claims x WHERE x.order_id=a.order_id) AS payment_claim,
 s.gross AS settled_gross,s.owner_share AS settled_owner_share,
 (a.base_amount*a.rate_bps+5000)/10000 AS exact_commission,
 COALESCE((SELECT SUM(r.amount) FROM completed_refunds r WHERE r.order_id=a.order_id),0) AS completed_refund_total,
 COALESCE((SELECT SUM(r.amount) FROM receipt_refunds r WHERE r.order_id=a.order_id AND r.kind='overpayment'),0) AS excess_returned,
 (MAX(0,a.base_amount-COALESCE((SELECT SUM(r.amount) FROM completed_refunds r WHERE r.order_id=a.order_id),0))*a.rate_bps+5000)/10000 AS retained_commission
 FROM seller_sale_attributions a JOIN orders o ON o.id=a.order_id
 JOIN order_finance f ON f.order_id=a.order_id AND f.kind='other'
 JOIN checkout_charge_components c ON c.order_id=a.order_id
 LEFT JOIN order_settlements s ON s.order_id=a.order_id AND s.kind='other'
 WHERE o.customer_id<>a.seller_id AND o.service_id=a.service_id
 AND EXISTS(SELECT 1 FROM audit_events x WHERE x.target_id=o.id AND x.action='invoice:direct_checkout');
CREATE VIEW seller_commission_review_ready AS
 SELECT * FROM seller_commission_review_source WHERE status='completed' AND payment_state='paid'
 AND invoice_base=base_amount AND actual_receipts-excess_returned=invoice_amount AND payment_claim=0
 AND NOT EXISTS(SELECT 1 FROM order_refunds r WHERE r.order_id=seller_commission_review_source.order_id)
 AND NOT EXISTS(SELECT 1 FROM receipt_refunds r WHERE r.order_id=seller_commission_review_source.order_id AND r.kind='partial_cancel')
 AND completed_refund_total BETWEEN 0 AND invoice_amount
 AND settled_gross=invoice_amount AND exact_commission IS NOT NULL
 AND exact_commission<=settled_owner_share-service_fee;
CREATE TABLE seller_commission_reviews(
 order_id TEXT PRIMARY KEY REFERENCES seller_sale_attributions(order_id),
 seller_id TEXT NOT NULL REFERENCES users(id),
 base_amount INTEGER NOT NULL CHECK(typeof(base_amount)='integer' AND base_amount BETWEEN 1 AND 999999999),
 rate_bps INTEGER NOT NULL CHECK(typeof(rate_bps)='integer' AND rate_bps BETWEEN 0 AND 10000),
 commission INTEGER NOT NULL CHECK(typeof(commission)='integer' AND commission>=0 AND commission=(base_amount*rate_bps+5000)/10000),
 actor_id TEXT NOT NULL REFERENCES users(id),
 reference TEXT NOT NULL CHECK(length(trim(reference)) BETWEEN 4 AND 120),
 created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer' AND created_at>=0)
);
CREATE INDEX seller_commission_review_seller ON seller_commission_reviews(seller_id,order_id);
CREATE TRIGGER seller_commission_review_guard BEFORE INSERT ON seller_commission_reviews
 WHEN NOT EXISTS(SELECT 1 FROM seller_commission_review_ready v WHERE v.order_id=NEW.order_id AND v.seller_id=NEW.seller_id AND v.base_amount=NEW.base_amount AND v.rate_bps=NEW.rate_bps AND v.exact_commission=NEW.commission AND NEW.created_at>=v.attributed_at)
 BEGIN SELECT RAISE(ABORT,'seller_commission_not_reviewable'); END;
CREATE TRIGGER seller_commission_review_no_update BEFORE UPDATE ON seller_commission_reviews BEGIN SELECT RAISE(ABORT,'seller_commission_review_immutable'); END;
CREATE TRIGGER seller_commission_review_no_delete BEFORE DELETE ON seller_commission_reviews BEGIN SELECT RAISE(ABORT,'seller_commission_review_immutable'); END;
-- END seller-commission-review.sql

-- BEGIN seller-ledger.sql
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
-- END seller-ledger.sql

-- BEGIN seller-payout-manual.sql
-- Alternate candidate schema only. Never install with seller-payout-transfer.sql.
-- Owner attests an external payment already made; no bank transfer is initiated.
-- Install the shared exclusive-mode guard FIRST. A second payout mode fails
-- before creating tables or replacing cash_movements, even on non-atomic SQL replay.
CREATE TRIGGER seller_payout_consumed_guard BEFORE INSERT ON seller_payout_consumed
WHEN NOT EXISTS(SELECT 1 FROM seller_payout_receipts t JOIN seller_payout_intents i ON i.id=t.intent_id WHERE t.intent_id=NEW.intent_id AND i.order_id=NEW.order_id AND t.amount=NEW.amount)
BEGIN SELECT RAISE(ABORT,'seller_payout_consumed_invalid'); END;
CREATE TABLE seller_payout_receipts(
 intent_id TEXT PRIMARY KEY REFERENCES seller_payout_intents(id),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0),
 reference TEXT NOT NULL UNIQUE CHECK(length(trim(reference)) BETWEEN 4 AND 80 AND reference=trim(reference)),
 actor_id TEXT NOT NULL REFERENCES users(id),
 transferred_at INTEGER NOT NULL CHECK(typeof(transferred_at)='integer' AND transferred_at>=0),
 recorded_at INTEGER NOT NULL CHECK(typeof(recorded_at)='integer' AND recorded_at>=transferred_at)
);
CREATE VIEW seller_manual_payout_ready AS
 SELECT i.id AS intent_id,i.order_id,i.seller_id,i.amount,d.created_at AS approved_at
 FROM seller_payout_intents i JOIN seller_payout_decisions d ON d.intent_id=i.id AND d.decision='approved'
 JOIN seller_payout_balance e ON e.order_id=i.order_id AND e.seller_id=i.seller_id
 WHERE e.payable_amount=i.amount AND e.payable_amount>0 AND NOT EXISTS(SELECT 1 FROM seller_payout_receipts t WHERE t.intent_id=i.id);
CREATE VIEW seller_manual_payout_history AS
 SELECT i.id AS intent_id,i.order_id,i.seller_id,t.amount,t.transferred_at,t.recorded_at,CASE WHEN e.facts_valid<>1 OR t.amount<>e.net_commission THEN 1 ELSE 0 END AS reconciliation_required,MAX(0,t.amount-e.net_commission) AS overpaid_amount
 FROM seller_payout_receipts t JOIN seller_payout_intents i ON i.id=t.intent_id
 JOIN seller_payout_balance e ON e.order_id=i.order_id;
-- Existing cash guards and closing calculations see the external payout receipt too.
DROP VIEW cash_movements;
CREATE VIEW cash_movements AS
 SELECT id,kind,delta,reference,event_at FROM cash_order_movements
 UNION ALL SELECT id,kind,delta,reference,event_at FROM cash_business_movements
 UNION ALL SELECT 'seller-payout:'||intent_id,'seller:payout',-amount,reference,transferred_at FROM seller_payout_receipts;
CREATE TRIGGER seller_manual_payout_guard BEFORE INSERT ON seller_payout_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM seller_manual_payout_ready q WHERE q.intent_id=NEW.intent_id AND q.amount=NEW.amount AND NEW.transferred_at>=q.approved_at) THEN RAISE(ABORT,'seller_manual_payout_not_eligible') END;
 SELECT CASE WHEN NEW.transferred_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=NEW.reference) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER seller_manual_payout_no_update BEFORE UPDATE ON seller_payout_receipts BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_manual_payout_no_delete BEFORE DELETE ON seller_payout_receipts BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;

-- Persist one consumption marker atomically with the external payout receipt.
CREATE TRIGGER seller_manual_payout_consume AFTER INSERT ON seller_payout_receipts
BEGIN INSERT INTO seller_payout_consumed(order_id,intent_id,amount) SELECT order_id,NEW.intent_id,NEW.amount FROM seller_payout_intents WHERE id=NEW.intent_id; END;
-- END seller-payout-manual.sql
