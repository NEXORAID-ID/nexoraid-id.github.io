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
