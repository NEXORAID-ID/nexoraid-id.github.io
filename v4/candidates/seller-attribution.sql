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
