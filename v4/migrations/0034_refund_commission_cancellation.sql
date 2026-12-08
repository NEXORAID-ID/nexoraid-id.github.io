-- Owner policy 2026-12-08: an order refund cancels its entire commission entitlement.
-- Historical cash, immutable settlements, approvals and payout receipts are never rewritten.
-- An overpayment correction is not a cancellation/refund of the order principal.
CREATE VIEW refunded_commission_orders AS
 SELECT order_id,MIN(created_at) AS first_refund_at FROM (
  SELECT order_id,created_at FROM completed_refunds
  UNION ALL SELECT order_id,created_at FROM order_refunds
  UNION ALL SELECT order_id,created_at FROM receipt_refunds WHERE kind='partial_cancel'
 ) GROUP BY order_id;
CREATE VIEW commission_eligible_settlements AS
 SELECT s.* FROM all_order_settlements s
 WHERE NOT EXISTS(SELECT 1 FROM refunded_commission_orders r WHERE r.order_id=s.order_id);
CREATE VIEW refund_commission_reversals AS
 SELECT s.order_id,s.worker_id,s.worker_share,s.owner_share,s.gross,r.first_refund_at
 FROM all_order_settlements s JOIN refunded_commission_orders r ON r.order_id=s.order_id;
-- Effective worker balances must recheck entitlement at request, approval AND cash recording.
CREATE VIEW worker_commission_balance_v34 AS
 SELECT u.id AS worker_id,
 COALESCE((SELECT SUM(worker_share) FROM commission_eligible_settlements WHERE worker_id=u.id),0) AS earned,
 COALESCE((SELECT SUM(amount) FROM payout_requests WHERE worker_id=u.id AND state='paid'),0) AS paid,
 COALESCE((SELECT SUM(amount) FROM payout_requests WHERE worker_id=u.id AND state='pending'),0) AS pending
 FROM users u;
DROP TRIGGER payout_balance_guard;
CREATE TRIGGER payout_balance_guard BEFORE INSERT ON payout_requests
WHEN NOT EXISTS(SELECT 1 FROM worker_commission_balance_v34 b WHERE b.worker_id=NEW.worker_id AND NEW.amount<=b.earned-b.paid-b.pending)
BEGIN SELECT RAISE(ABORT,'insufficient_balance'); END;
CREATE TRIGGER payout_refund_approval_guard_v34 BEFORE INSERT ON payout_approvals
WHEN NOT EXISTS(SELECT 1 FROM payout_requests p JOIN worker_commission_balance_v34 b ON b.worker_id=p.worker_id WHERE p.id=NEW.payout_id AND p.state='pending' AND b.earned>=b.paid+b.pending)
BEGIN SELECT RAISE(ABORT,'refund_commission_balance'); END;
CREATE TRIGGER payout_refund_paid_guard_v34 BEFORE UPDATE OF state ON payout_requests
WHEN NEW.state='paid' AND OLD.state<>'paid' AND NOT EXISTS(SELECT 1 FROM worker_commission_balance_v34 b WHERE b.worker_id=NEW.worker_id AND b.earned>=b.paid+b.pending)
BEGIN SELECT RAISE(ABORT,'refund_commission_balance'); END;
-- Entire Seller commission reversed once on the first actual completed refund,
-- subsequent partial refunds remain cash events but cannot reverse twice.
DROP VIEW seller_refund_adjustments;
CREATE VIEW seller_refund_adjustments AS
 WITH ordered AS (
 SELECT r.id AS refund_id,r.order_id,r.created_at,MAX(r.created_at,e.created_at) AS recognized_at,r.amount,e.seller_id,e.amount AS original_commission,a.base_amount,
 SUM(r.amount) OVER(PARTITION BY r.order_id ORDER BY r.created_at,r.id ROWS UNBOUNDED PRECEDING) AS cumulative_refund,
 ROW_NUMBER() OVER(PARTITION BY r.order_id ORDER BY r.created_at,r.id) AS refund_number
 FROM completed_refunds r JOIN seller_earning_entries e ON e.order_id=r.order_id JOIN seller_sale_attributions a ON a.order_id=e.order_id
 )
 SELECT refund_id,order_id,seller_id,created_at,recognized_at,amount AS refund_amount,MIN(base_amount,cumulative_refund) AS cumulative_principal_refund,
 0 AS retained_commission,CASE WHEN refund_number=1 THEN original_commission ELSE 0 END AS reduction
 FROM ordered;
CREATE TRIGGER seller_refunded_review_guard_v34 BEFORE INSERT ON seller_commission_reviews
WHEN EXISTS(SELECT 1 FROM refunded_commission_orders r WHERE r.order_id=NEW.order_id)
BEGIN SELECT RAISE(ABORT,'seller_refunded_order'); END;
CREATE TRIGGER seller_refunded_earning_guard_v34 BEFORE INSERT ON seller_earning_entries
WHEN EXISTS(SELECT 1 FROM refunded_commission_orders r WHERE r.order_id=NEW.order_id)
BEGIN SELECT RAISE(ABORT,'seller_refunded_order'); END;
CREATE VIEW refund_commission_policy_v34 AS SELECT 34 AS version;
