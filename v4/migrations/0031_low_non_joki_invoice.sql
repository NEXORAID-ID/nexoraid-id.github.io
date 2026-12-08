CREATE TABLE "__low_invoice_guard" (ok INTEGER NOT NULL CHECK(ok=1));
CREATE TABLE "__low_invoice_copy_0" AS SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "order_finance";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "order_finance")=(SELECT COUNT(*) FROM "__low_invoice_copy_0") AND NOT EXISTS(SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "order_finance" EXCEPT SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "__low_invoice_copy_0") AND NOT EXISTS(SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "__low_invoice_copy_0" EXCEPT SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "order_finance") THEN 1 ELSE 0 END;
CREATE TABLE "__low_invoice_copy_1" AS SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "order_cost_basis";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "order_cost_basis")=(SELECT COUNT(*) FROM "__low_invoice_copy_1") AND NOT EXISTS(SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "order_cost_basis" EXCEPT SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "__low_invoice_copy_1") AND NOT EXISTS(SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "__low_invoice_copy_1" EXCEPT SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "order_cost_basis") THEN 1 ELSE 0 END;
CREATE TABLE "__low_invoice_copy_2" AS SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "order_receipts";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "order_receipts")=(SELECT COUNT(*) FROM "__low_invoice_copy_2") AND NOT EXISTS(SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "order_receipts" EXCEPT SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_2") AND NOT EXISTS(SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_2" EXCEPT SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "order_receipts") THEN 1 ELSE 0 END;
CREATE TABLE "__low_invoice_copy_3" AS SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "receipt_refunds";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "receipt_refunds")=(SELECT COUNT(*) FROM "__low_invoice_copy_3") AND NOT EXISTS(SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "receipt_refunds" EXCEPT SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_3") AND NOT EXISTS(SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_3" EXCEPT SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "receipt_refunds") THEN 1 ELSE 0 END;
CREATE TABLE "__low_invoice_copy_4" AS SELECT "order_id","amount","reference","actor_id","created_at" FROM "seller_order_fees";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "seller_order_fees")=(SELECT COUNT(*) FROM "__low_invoice_copy_4") AND NOT EXISTS(SELECT "order_id","amount","reference","actor_id","created_at" FROM "seller_order_fees" EXCEPT SELECT "order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_4") AND NOT EXISTS(SELECT "order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_4" EXCEPT SELECT "order_id","amount","reference","actor_id","created_at" FROM "seller_order_fees") THEN 1 ELSE 0 END;
DROP TRIGGER "order_paid_before_progress";
DROP TRIGGER "order_evidence_before_completion";
DROP TRIGGER "order_paid_cancel_guard";
DROP TRIGGER "refund_cancel";
DROP TRIGGER "supplier_balance_guard";
DROP TRIGGER "investor_principal_guard";
DROP TRIGGER "worker_role_active_guard";
DROP TRIGGER "invoice_claim_lock";
DROP TRIGGER "attachment_quota";
DROP TRIGGER "checkout_quota";
DROP TRIGGER "disabled_catalog_guard";
DROP TRIGGER "session_metadata_cleanup";
DROP TRIGGER "completed_refund_guard";
DROP TRIGGER "refund_reference_guard";
DROP TRIGGER "web_ticket_order_insert";
DROP TRIGGER "refund_only_before_work";
DROP TRIGGER "cash_opening_no_update";
DROP TRIGGER "cash_opening_no_delete";
DROP TRIGGER "investor_attestation_immutable";
DROP TRIGGER "investor_attestation_no_delete";
DROP TRIGGER "investor_distribution_attestation";
DROP TRIGGER "rental_capacity_guard";
DROP TRIGGER "rental_release";
DROP TRIGGER "variant_parent_guard";
DROP TRIGGER "order_policy_snapshot";
DROP TRIGGER "policy_snapshot_immutable";
DROP TRIGGER "policy_snapshot_no_delete";
DROP TRIGGER "cash_period_close_guard";
DROP TRIGGER "cash_period_no_update";
DROP TRIGGER "cash_period_no_delete";
DROP TRIGGER "cash_guard_order_finance_insert";
DROP TRIGGER "cash_guard_order_finance_delete";
DROP TRIGGER "cash_guard_order_refunds_insert";
DROP TRIGGER "cash_guard_order_refunds_update";
DROP TRIGGER "cash_guard_order_refunds_delete";
DROP TRIGGER "cash_guard_completed_refunds_insert";
DROP TRIGGER "cash_guard_completed_refunds_update";
DROP TRIGGER "cash_guard_completed_refunds_delete";
DROP TRIGGER "cash_guard_payout_requests_insert";
DROP TRIGGER "cash_guard_payout_requests_update";
DROP TRIGGER "cash_guard_payout_requests_delete";
DROP TRIGGER "cash_guard_operating_expenses_insert";
DROP TRIGGER "cash_guard_operating_expenses_update";
DROP TRIGGER "cash_guard_operating_expenses_delete";
DROP TRIGGER "cash_guard_supplier_movements_insert";
DROP TRIGGER "cash_guard_supplier_movements_update";
DROP TRIGGER "cash_guard_supplier_movements_delete";
DROP TRIGGER "cash_guard_investor_capital_insert";
DROP TRIGGER "cash_guard_investor_capital_update";
DROP TRIGGER "cash_guard_investor_capital_delete";
DROP TRIGGER "cash_guard_investor_distributions_insert";
DROP TRIGGER "cash_guard_investor_distributions_update";
DROP TRIGGER "cash_guard_investor_distributions_delete";
DROP TRIGGER "payout_approval_pending";
DROP TRIGGER "payout_approval_no_update";
DROP TRIGGER "payout_approval_no_delete";
DROP TRIGGER "payout_paid_requires_approval";
DROP TRIGGER "payout_initial_pending";
DROP TRIGGER "cash_guard_order_finance_update";
DROP TRIGGER "receipt_invoice_lock";
DROP TRIGGER "receipt_apply";
DROP TRIGGER "receipt_no_update";
DROP TRIGGER "receipt_no_delete";
DROP TRIGGER "partial_cancel_guard";
DROP TRIGGER "partial_refund_cancel";
DROP TRIGGER "receipt_refund_no_update";
DROP TRIGGER "receipt_refund_no_delete";
DROP TRIGGER "ticket_closure_checkout_fence";
DROP TRIGGER "ticket_closure_no_relink";
DROP TRIGGER "seller_fee_guard";
DROP TRIGGER "seller_fee_no_update";
DROP TRIGGER "seller_fee_no_delete";
DROP TRIGGER "seller_fee_invoice_guard";
DROP TRIGGER "seller_fee_before_complete";
DROP TRIGGER "seller_settlement_complete";
DROP TRIGGER "seller_settlement_no_update";
DROP TRIGGER "seller_settlement_no_delete";
DROP TRIGGER "payout_balance_guard";
DROP TRIGGER "cost_basis_guard";
DROP TRIGGER "cost_basis_no_update";
DROP TRIGGER "cost_basis_no_delete";
DROP TRIGGER "investor_post_policy_guard";
DROP TRIGGER "investor_policy_conflict";
DROP TRIGGER "investor_capital_policy_conflict";
DROP TRIGGER "investor_post_policy_no_update";
DROP TRIGGER "investor_post_policy_no_delete";
DROP TRIGGER "investor_distribution_post_guard";
DROP TRIGGER "bonus_expense_guard";
DROP TRIGGER "bonus_no_update";
DROP TRIGGER "bonus_no_delete";
DROP TRIGGER "bonus_single_set_budget";
DROP TRIGGER "suspension_revoke_sessions";
DROP TRIGGER "suspended_session_insert";
DROP TRIGGER "suspended_session_update";
DROP TRIGGER "direct_invoice_lock";
DROP TRIGGER "checkout_charge_guard";
DROP TRIGGER "checkout_charge_audit";
DROP TRIGGER "checkout_charge_no_update";
DROP TRIGGER "checkout_charge_no_delete";
DROP TRIGGER "checkout_charge_seller_guard";
DROP TRIGGER "checkout_charge_invoice_guard";
DROP TRIGGER "checkout_charge_invoice_update_guard";
DROP TRIGGER "order_handoff_apply";
DROP TRIGGER "order_handoff_no_update";
DROP TRIGGER "order_handoff_no_delete";
DROP TRIGGER "order_handoff_assignment_guard";
DROP TRIGGER "order_settlement_after_completion";
DROP TRIGGER "receipt_guard";
DROP TRIGGER "direct_correction_guard_v28";
DROP TRIGGER "direct_payment_claim_guard";
DROP TRIGGER "direct_payment_claim_clear";
DROP TRIGGER "receipt_refund_guard";
DROP TRIGGER "order_handoff_policy_v28";
DROP TRIGGER "seller_rate_no_update";
DROP TRIGGER "seller_rate_no_delete";
DROP TRIGGER "seller_program_no_update";
DROP TRIGGER "seller_program_no_delete";
DROP TRIGGER "seller_attribution_no_update";
DROP TRIGGER "seller_attribution_no_delete";
DROP TRIGGER "seller_attribution_insert_guard";
DROP TRIGGER "seller_commission_review_guard";
DROP TRIGGER "seller_commission_review_no_update";
DROP TRIGGER "seller_commission_review_no_delete";
DROP TRIGGER "seller_earning_guard";
DROP TRIGGER "seller_earning_no_update";
DROP TRIGGER "seller_earning_no_delete";
DROP TRIGGER "seller_payout_consumed_no_update";
DROP TRIGGER "seller_payout_consumed_no_delete";
DROP TRIGGER "seller_payout_intent_guard";
DROP TRIGGER "seller_payout_decision_guard";
DROP TRIGGER "seller_payout_intent_no_update";
DROP TRIGGER "seller_payout_intent_no_delete";
DROP TRIGGER "seller_payout_decision_no_update";
DROP TRIGGER "seller_payout_decision_no_delete";
DROP TRIGGER "seller_candidate_investor_distribution_hold";
DROP TRIGGER "seller_payout_consumed_guard";
DROP TRIGGER "seller_manual_payout_guard";
DROP TRIGGER "seller_manual_payout_no_update";
DROP TRIGGER "seller_manual_payout_no_delete";
DROP TRIGGER "seller_manual_payout_consume";
DROP TRIGGER "catalog_product_registry_insert_guard";
DROP TRIGGER "catalog_product_registry_update_guard";
DROP TRIGGER "catalog_product_registry_no_delete";
DROP TRIGGER "catalog_inventory_insert_guard";
DROP TRIGGER "catalog_inventory_update_guard";
DROP TRIGGER "catalog_inventory_no_delete";
DROP TRIGGER "catalog_inventory_order_guard";
DROP TRIGGER "catalog_inventory_order_identity_guard";
DROP TRIGGER "catalog_inventory_terminal_guard";
DROP TRIGGER "catalog_inventory_consume";
DROP TRIGGER "catalog_image_insert_budget";
DROP TRIGGER "catalog_image_update_budget";
DROP TRIGGER "order_handoff_guard";
DROP TRIGGER "worker_management_active_guard";
DROP TRIGGER "rental_on_demand_policy_no_update";
DROP TRIGGER "rental_on_demand_policy_no_delete";
DROP TRIGGER "rental_on_demand_orders_no_update";
DROP TRIGGER "rental_on_demand_orders_no_delete";
DROP TRIGGER "rental_order_capacity";
DROP TRIGGER "rental_capacity_required";
DROP TRIGGER "rental_reserve";
DROP TRIGGER "rental_on_demand_record";
DROP TRIGGER "rental_on_demand_identity_guard";
DROP VIEW "catalog_inventory_availability";
DROP VIEW "cash_movements";
DROP VIEW "seller_manual_payout_history";
DROP VIEW "seller_manual_payout_ready";
DROP VIEW "seller_payout_balance";
DROP VIEW "seller_earning_status";
DROP VIEW "seller_refund_adjustments";
DROP VIEW "seller_commission_review_ready";
DROP VIEW "seller_commission_review_source";
DROP VIEW "checkout_charge_ledger";
DROP VIEW "checkout_charge_components";
DROP VIEW "all_order_settlements";
DROP VIEW "cash_order_movements";
DROP VIEW "cash_receipt_movements";
DROP VIEW "order_payment_totals";
DROP VIEW "cash_business_movements";
DROP TABLE "seller_order_fees";
DROP TABLE "receipt_refunds";
DROP TABLE "order_receipts";
DROP TABLE "order_cost_basis";
DROP TABLE "order_finance";
CREATE TABLE order_finance (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 999999999),
 kind TEXT NOT NULL CHECK(kind IN ('joki','other','seller')),
 state TEXT NOT NULL DEFAULT 'quoted' CHECK(state IN ('quoted','paid')),
 quoted_by TEXT NOT NULL REFERENCES users(id),
 quoted_at INTEGER NOT NULL,
 paid_by TEXT REFERENCES users(id),
 paid_at INTEGER,
 payment_ref TEXT,
 
 CHECK((state='quoted' AND paid_by IS NULL AND paid_at IS NULL) OR (state='paid' AND paid_by IS NOT NULL AND paid_at IS NOT NULL AND payment_ref IS NOT NULL))
);
INSERT INTO "order_finance" ("order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref") SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "__low_invoice_copy_0";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "order_finance")=(SELECT COUNT(*) FROM "__low_invoice_copy_0") AND NOT EXISTS(SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "order_finance" EXCEPT SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "__low_invoice_copy_0") AND NOT EXISTS(SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "__low_invoice_copy_0" EXCEPT SELECT "order_id","amount","kind","state","quoted_by","quoted_at","paid_by","paid_at","payment_ref" FROM "order_finance") THEN 1 ELSE 0 END;
CREATE TABLE order_cost_basis (
 order_id TEXT PRIMARY KEY REFERENCES order_finance(order_id), amount INTEGER NOT NULL CHECK(amount BETWEEN 0 AND 999999999),
 reference TEXT NOT NULL CHECK(length(reference) BETWEEN 4 AND 80), note TEXT NOT NULL CHECK(length(note) BETWEEN 3 AND 200),
 actor_id TEXT NOT NULL REFERENCES users(id),created_at INTEGER NOT NULL
);
INSERT INTO "order_cost_basis" ("order_id","amount","reference","note","actor_id","created_at") SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "__low_invoice_copy_1";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "order_cost_basis")=(SELECT COUNT(*) FROM "__low_invoice_copy_1") AND NOT EXISTS(SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "order_cost_basis" EXCEPT SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "__low_invoice_copy_1") AND NOT EXISTS(SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "__low_invoice_copy_1" EXCEPT SELECT "order_id","amount","reference","note","actor_id","created_at" FROM "order_cost_basis") THEN 1 ELSE 0 END;
CREATE TABLE order_receipts (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES order_finance(order_id),
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 999999999),
 reference TEXT NOT NULL UNIQUE CHECK(length(reference) BETWEEN 4 AND 80),
 actor_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL
);
INSERT INTO "order_receipts" ("id","order_id","amount","reference","actor_id","created_at") SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_2";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "order_receipts")=(SELECT COUNT(*) FROM "__low_invoice_copy_2") AND NOT EXISTS(SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "order_receipts" EXCEPT SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_2") AND NOT EXISTS(SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_2" EXCEPT SELECT "id","order_id","amount","reference","actor_id","created_at" FROM "order_receipts") THEN 1 ELSE 0 END;
CREATE TABLE receipt_refunds (
 id TEXT PRIMARY KEY,order_id TEXT NOT NULL REFERENCES order_finance(order_id),
 kind TEXT NOT NULL CHECK(kind IN ('partial_cancel','overpayment')),
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 999999999),
 reference TEXT NOT NULL UNIQUE CHECK(length(reference) BETWEEN 4 AND 80),
 actor_id TEXT NOT NULL REFERENCES users(id),created_at INTEGER NOT NULL
);
INSERT INTO "receipt_refunds" ("id","order_id","kind","amount","reference","actor_id","created_at") SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_3";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "receipt_refunds")=(SELECT COUNT(*) FROM "__low_invoice_copy_3") AND NOT EXISTS(SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "receipt_refunds" EXCEPT SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_3") AND NOT EXISTS(SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_3" EXCEPT SELECT "id","order_id","kind","amount","reference","actor_id","created_at" FROM "receipt_refunds") THEN 1 ELSE 0 END;
CREATE TABLE seller_order_fees (
 order_id TEXT PRIMARY KEY REFERENCES order_finance(order_id), amount INTEGER NOT NULL CHECK(amount BETWEEN 0 AND 999999999),
 reference TEXT NOT NULL CHECK(length(reference) BETWEEN 4 AND 80), actor_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL
);
INSERT INTO "seller_order_fees" ("order_id","amount","reference","actor_id","created_at") SELECT "order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_4";
INSERT INTO "__low_invoice_guard" SELECT CASE WHEN (SELECT COUNT(*) FROM "seller_order_fees")=(SELECT COUNT(*) FROM "__low_invoice_copy_4") AND NOT EXISTS(SELECT "order_id","amount","reference","actor_id","created_at" FROM "seller_order_fees" EXCEPT SELECT "order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_4") AND NOT EXISTS(SELECT "order_id","amount","reference","actor_id","created_at" FROM "__low_invoice_copy_4" EXCEPT SELECT "order_id","amount","reference","actor_id","created_at" FROM "seller_order_fees") THEN 1 ELSE 0 END;
CREATE UNIQUE INDEX order_finance_paid_reference ON order_finance(payment_ref) WHERE state='paid';
CREATE INDEX order_receipts_order ON order_receipts(order_id);
CREATE INDEX receipt_refunds_order ON receipt_refunds(order_id);
CREATE VIEW cash_business_movements AS
 SELECT 'expense:'||id AS id,'expense' AS kind,-amount AS delta,reference,created_at AS event_at FROM operating_expenses
 UNION ALL SELECT 'supplier:'||id,'supplier:'||kind,CASE kind WHEN 'deposit' THEN -amount ELSE amount END,reference,created_at FROM supplier_movements WHERE kind IN ('deposit','withdrawal')
 UNION ALL SELECT 'capital:'||id,'investor:capital',amount,reference,created_at FROM investor_capital
 UNION ALL SELECT 'distribution:'||id,'investor:distribution',-(investor_share+principal_return),reference,created_at FROM investor_distributions;
CREATE VIEW order_payment_totals AS
 SELECT f.order_id,f.amount AS invoice_amount,
 COALESCE((SELECT SUM(r.amount) FROM order_receipts r WHERE r.order_id=f.order_id),0)+CASE WHEN f.state='paid' AND NOT EXISTS(SELECT 1 FROM order_receipts r WHERE r.order_id=f.order_id AND r.reference=f.payment_ref) THEN f.amount ELSE 0 END AS received,
 COALESCE((SELECT SUM(amount) FROM receipt_refunds r WHERE r.order_id=f.order_id AND kind='overpayment'),0) AS excess_returned,
 COALESCE((SELECT SUM(amount) FROM receipt_refunds r WHERE r.order_id=f.order_id AND kind='partial_cancel'),0) AS partial_returned
 FROM order_finance f;
CREATE VIEW cash_receipt_movements AS
 SELECT 'receipt:'||id AS id,'payment' AS kind,amount AS delta,reference,created_at AS event_at FROM order_receipts
 UNION ALL SELECT 'receipt-refund:'||id,'refund',-amount,reference,created_at FROM receipt_refunds;
CREATE VIEW cash_order_movements AS
 SELECT 'payment:'||order_id AS id,'payment' AS kind,amount AS delta,payment_ref AS reference,paid_at AS event_at FROM order_finance f WHERE state='paid' AND NOT EXISTS(SELECT 1 FROM order_receipts r WHERE r.order_id=f.order_id AND r.reference=f.payment_ref)
 UNION ALL SELECT 'refund:'||order_id,'refund',-amount,reference,created_at FROM order_refunds
 UNION ALL SELECT 'completed-refund:'||id,'refund',-amount,reference,created_at FROM completed_refunds
 UNION ALL SELECT 'payout:'||id,'payout',-amount,reference,reviewed_at FROM payout_requests WHERE state='paid'
 UNION ALL SELECT id,kind,delta,reference,event_at FROM cash_receipt_movements;
CREATE VIEW all_order_settlements AS SELECT order_id,worker_id,kind,gross,worker_share,owner_share,created_at FROM order_settlements UNION ALL SELECT order_id,worker_id,kind,gross,worker_share,owner_share,created_at FROM seller_settlements;
CREATE VIEW checkout_charge_components AS
SELECT f.order_id,f.amount-COALESCE(c.amount,0) AS base_amount,COALESCE(c.amount,0) AS service_fee,f.amount
FROM order_finance f LEFT JOIN checkout_fee_charges c ON c.order_id=f.order_id;
CREATE VIEW checkout_charge_ledger AS
SELECT c.*,MIN(c.base_amount,p.received) AS base_received,MAX(0,MIN(c.amount,p.received)-c.base_amount) AS fee_received,
 MAX(0,COALESCE((SELECT amount FROM order_refunds WHERE order_id=c.order_id),0)+COALESCE((SELECT SUM(amount) FROM completed_refunds WHERE order_id=c.order_id),0)+p.partial_returned-c.base_amount) AS fee_refunded
FROM checkout_charge_components c JOIN order_payment_totals p ON p.order_id=c.order_id;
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
CREATE VIEW seller_manual_payout_ready AS
 SELECT i.id AS intent_id,i.order_id,i.seller_id,i.amount,d.created_at AS approved_at
 FROM seller_payout_intents i JOIN seller_payout_decisions d ON d.intent_id=i.id AND d.decision='approved'
 JOIN seller_payout_balance e ON e.order_id=i.order_id AND e.seller_id=i.seller_id
 WHERE e.payable_amount=i.amount AND e.payable_amount>0 AND NOT EXISTS(SELECT 1 FROM seller_payout_receipts t WHERE t.intent_id=i.id);
CREATE VIEW seller_manual_payout_history AS
 SELECT i.id AS intent_id,i.order_id,i.seller_id,t.amount,t.transferred_at,t.recorded_at,CASE WHEN e.facts_valid<>1 OR t.amount<>e.net_commission THEN 1 ELSE 0 END AS reconciliation_required,MAX(0,t.amount-e.net_commission) AS overpaid_amount
 FROM seller_payout_receipts t JOIN seller_payout_intents i ON i.id=t.intent_id
 JOIN seller_payout_balance e ON e.order_id=i.order_id;
CREATE VIEW cash_movements AS
 SELECT id,kind,delta,reference,event_at FROM cash_order_movements
 UNION ALL SELECT id,kind,delta,reference,event_at FROM cash_business_movements
 UNION ALL SELECT 'seller-payout:'||intent_id,'seller:payout',-amount,reference,transferred_at FROM seller_payout_receipts;
CREATE VIEW catalog_inventory_availability AS
SELECT i.service_id,i.on_hand,COALESCE(SUM(o.quantity),0) AS reserved,i.on_hand-COALESCE(SUM(o.quantity),0) AS available
FROM catalog_inventory i LEFT JOIN orders o ON o.service_id=i.service_id AND o.status IN ('requested','claimed','confirmed','processing')
GROUP BY i.service_id,i.on_hand;
CREATE TRIGGER order_paid_before_progress BEFORE UPDATE OF status ON orders
WHEN NEW.status<>OLD.status AND NEW.status IN ('processing','completed')
 AND NOT EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=NEW.id AND f.state='paid')
BEGIN SELECT RAISE(ABORT,'payment_required'); END;
CREATE TRIGGER order_evidence_before_completion BEFORE UPDATE OF status ON orders
WHEN NEW.status<>OLD.status AND NEW.status='completed'
 AND NOT EXISTS(SELECT 1 FROM order_work w WHERE w.order_id=NEW.id AND w.worker_id=NEW.assigned_to)
BEGIN SELECT RAISE(ABORT,'evidence_required'); END;
CREATE TRIGGER order_paid_cancel_guard BEFORE UPDATE OF status ON orders
WHEN NEW.status<>OLD.status AND NEW.status='cancelled'
 AND EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=NEW.id AND f.state='paid')
 AND NOT EXISTS(SELECT 1 FROM order_refunds r JOIN order_finance f ON f.order_id=r.order_id WHERE r.order_id=NEW.id AND r.amount=f.amount)
BEGIN SELECT RAISE(ABORT,'refund_review_required'); END;
CREATE TRIGGER refund_cancel AFTER INSERT ON order_refunds
BEGIN UPDATE orders SET status='cancelled',updated_at=NEW.created_at WHERE id=NEW.order_id; END;
CREATE TRIGGER supplier_balance_guard BEFORE INSERT ON supplier_movements
WHEN NEW.kind<>'deposit' AND NEW.amount>(SELECT COALESCE(SUM(CASE WHEN kind='deposit' THEN amount ELSE -amount END),0) FROM supplier_movements WHERE supplier_id=NEW.supplier_id)
BEGIN SELECT RAISE(ABORT,'supplier_balance_insufficient'); END;
CREATE TRIGGER investor_principal_guard BEFORE INSERT ON investor_distributions
WHEN NEW.principal_return>(SELECT amount FROM investor_capital WHERE id=NEW.capital_id)-(SELECT COALESCE(SUM(principal_return),0) FROM investor_distributions WHERE capital_id=NEW.capital_id)
BEGIN SELECT RAISE(ABORT,'principal_exceeded'); END;
CREATE TRIGGER worker_role_active_guard BEFORE UPDATE OF role ON users
WHEN OLD.role='worker' AND NEW.role<>'worker' AND EXISTS(SELECT 1 FROM orders WHERE assigned_to=OLD.id AND status IN ('claimed','confirmed','processing'))
BEGIN SELECT RAISE(ABORT,'worker_has_active_orders'); END;
CREATE TRIGGER invoice_claim_lock BEFORE UPDATE OF amount ON order_finance
WHEN NEW.amount<>OLD.amount AND EXISTS(SELECT 1 FROM payment_claims WHERE order_id=OLD.order_id)
BEGIN SELECT RAISE(ABORT,'payment_claim_exists'); END;
CREATE TRIGGER attachment_quota BEFORE INSERT ON order_attachments
WHEN (SELECT COUNT(*) FROM order_attachments WHERE order_id=NEW.order_id AND kind=NEW.kind)>=3
BEGIN SELECT RAISE(ABORT,'attachment_quota'); END;
CREATE TRIGGER checkout_quota BEFORE INSERT ON checkout_groups WHEN NEW.item_count+(SELECT COUNT(*) FROM orders WHERE customer_id=NEW.customer_id AND created_at>=NEW.created_at-3600)>5 BEGIN SELECT RAISE(ABORT,'checkout_quota'); END;
CREATE TRIGGER disabled_catalog_guard BEFORE INSERT ON orders WHEN EXISTS(SELECT 1 FROM catalog_overrides WHERE service_id=NEW.service_id AND enabled=0) BEGIN SELECT RAISE(ABORT,'catalog_disabled'); END;
CREATE TRIGGER session_metadata_cleanup AFTER DELETE ON sessions BEGIN DELETE FROM session_metadata WHERE token_hash=OLD.token_hash; END;
CREATE TRIGGER completed_refund_guard BEFORE INSERT ON completed_refunds
WHEN NOT EXISTS(SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id WHERE o.id=NEW.order_id AND o.status='completed' AND f.state='paid' AND NEW.amount<=f.amount-(SELECT COALESCE(SUM(amount),0) FROM completed_refunds WHERE order_id=o.id))
OR EXISTS(SELECT 1 FROM order_refunds WHERE reference=NEW.reference OR order_id=NEW.order_id)
BEGIN SELECT RAISE(ABORT,'refund_limit'); END;
CREATE TRIGGER refund_reference_guard BEFORE INSERT ON order_refunds
WHEN EXISTS(SELECT 1 FROM completed_refunds WHERE reference=NEW.reference)
BEGIN SELECT RAISE(ABORT,'refund_duplicate_reference'); END;
CREATE TRIGGER web_ticket_order_insert AFTER INSERT ON orders BEGIN
 INSERT INTO web_ticket_outbox(order_id) VALUES(NEW.id);
END;
CREATE TRIGGER refund_only_before_work BEFORE INSERT ON order_refunds
WHEN NOT EXISTS(SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id WHERE o.id=NEW.order_id AND o.status IN ('claimed','confirmed','processing') AND f.state='paid' AND f.amount=NEW.amount)
BEGIN SELECT RAISE(ABORT,'refund_not_allowed'); END;
CREATE TRIGGER cash_opening_no_update BEFORE UPDATE ON cash_opening BEGIN SELECT RAISE(ABORT,'opening_immutable'); END;
CREATE TRIGGER cash_opening_no_delete BEFORE DELETE ON cash_opening BEGIN SELECT RAISE(ABORT,'opening_immutable'); END;
CREATE TRIGGER investor_attestation_immutable BEFORE UPDATE ON investor_attestations BEGIN SELECT RAISE(ABORT,'agreement_immutable'); END;
CREATE TRIGGER investor_attestation_no_delete BEFORE DELETE ON investor_attestations BEGIN SELECT RAISE(ABORT,'agreement_immutable'); END;
CREATE TRIGGER investor_distribution_attestation BEFORE INSERT ON investor_distributions
WHEN NOT EXISTS(SELECT 1 FROM investor_attestations WHERE capital_id=NEW.capital_id)
BEGIN SELECT RAISE(ABORT,'agreement_required'); END;
CREATE TRIGGER rental_capacity_guard BEFORE UPDATE OF units ON rental_capacity
WHEN NEW.units<(SELECT COALESCE(SUM(units),0) FROM rental_reservations WHERE service_id=NEW.service_id AND (release_at IS NULL OR release_at>unixepoch()))
BEGIN SELECT RAISE(ABORT,'rental_capacity_below_reserved'); END;
CREATE TRIGGER rental_release AFTER UPDATE OF status ON orders
WHEN OLD.status<>NEW.status AND NEW.status IN ('completed','cancelled')
BEGIN UPDATE rental_reservations SET release_at=unixepoch()+CASE WHEN NEW.status='completed' THEN 2592000 ELSE 0 END WHERE order_id=NEW.id AND release_at IS NULL; END;
CREATE TRIGGER variant_parent_guard BEFORE INSERT ON orders
WHEN instr(NEW.service_id,'-v-')>0 AND EXISTS (
 SELECT 1 FROM catalog_overrides
 WHERE service_id=substr(NEW.service_id,1,instr(NEW.service_id,'-v-')-1) AND enabled=0
)
BEGIN SELECT RAISE(ABORT,'catalog_disabled'); END;
CREATE TRIGGER order_policy_snapshot AFTER INSERT ON orders
BEGIN
 INSERT INTO order_policy_snapshots
 SELECT NEW.id,p.unit_cost,p.warranty_days,p.warranty_terms,
 CASE WHEN NEW.estimate IS NULL THEN 0 WHEN p.service_id IS NULL THEN COALESCE(c.promo_percent,0)
 WHEN p.promo_start<=NEW.created_at AND NEW.created_at<p.promo_end AND NEW.quantity>=p.promo_min_quantity THEN p.promo_percent ELSE 0 END,
 CASE WHEN NEW.estimate IS NULL THEN NULL WHEN p.service_id IS NULL AND COALESCE(c.promo_percent,0)>0 THEN 'Diskon lama; periode belum dikonfirmasi.'
 WHEN p.promo_percent>0 AND p.promo_start<=NEW.created_at AND NEW.created_at<p.promo_end AND NEW.quantity>=p.promo_min_quantity THEN p.promo_terms ELSE NULL END,
 NEW.created_at,
 CASE WHEN NEW.estimate IS NOT NULL AND p.promo_percent>0 AND p.promo_start<=NEW.created_at AND NEW.created_at<p.promo_end AND NEW.quantity>=p.promo_min_quantity THEN p.promo_start END,
 CASE WHEN NEW.estimate IS NOT NULL AND p.promo_percent>0 AND p.promo_start<=NEW.created_at AND NEW.created_at<p.promo_end AND NEW.quantity>=p.promo_min_quantity THEN p.promo_end END,
 CASE WHEN NEW.estimate IS NOT NULL AND p.promo_percent>0 AND p.promo_start<=NEW.created_at AND NEW.created_at<p.promo_end AND NEW.quantity>=p.promo_min_quantity THEN p.promo_min_quantity END,
 CASE WHEN NEW.estimate IS NOT NULL AND p.service_id IS NULL AND COALESCE(c.promo_percent,0)>0 THEN 1 ELSE 0 END
 FROM (SELECT 1) LEFT JOIN service_policies p ON p.service_id=NEW.service_id LEFT JOIN catalog_overrides c ON c.service_id=NEW.service_id;
END;
CREATE TRIGGER policy_snapshot_immutable BEFORE UPDATE ON order_policy_snapshots BEGIN SELECT RAISE(ABORT,'policy_snapshot_immutable'); END;
CREATE TRIGGER policy_snapshot_no_delete BEFORE DELETE ON order_policy_snapshots BEGIN SELECT RAISE(ABORT,'policy_snapshot_immutable'); END;
CREATE TRIGGER cash_period_close_guard BEFORE INSERT ON cash_period_closes
WHEN NOT EXISTS(SELECT 1 FROM cash_opening WHERE id=1)
 OR NEW.start_at<>COALESCE((SELECT MAX(end_at) FROM cash_period_closes),(SELECT effective_at FROM cash_opening WHERE id=1))
 OR EXISTS(SELECT 1 FROM cash_movements WHERE event_at>(SELECT effective_at FROM cash_opening WHERE id=1) AND event_at<=NEW.end_at AND (reference IS NULL OR length(trim(reference))<4))
 OR EXISTS(SELECT 1 FROM cash_movements WHERE event_at<=NEW.end_at AND reference IS NOT NULL GROUP BY trim(reference) HAVING COUNT(*)>1)
 OR NEW.incoming<>(SELECT COALESCE(SUM(CASE WHEN delta>0 THEN delta ELSE 0 END),0) FROM cash_movements WHERE event_at>NEW.start_at AND event_at<=NEW.end_at)
 OR NEW.outgoing<>(SELECT COALESCE(SUM(CASE WHEN delta<0 THEN -delta ELSE 0 END),0) FROM cash_movements WHERE event_at>NEW.start_at AND event_at<=NEW.end_at)
 OR NEW.movement_count<>(SELECT COUNT(*) FROM cash_movements WHERE event_at>NEW.start_at AND event_at<=NEW.end_at)
 OR NEW.closing_balance<>(SELECT amount FROM cash_opening WHERE id=1)+(SELECT COALESCE(SUM(delta),0) FROM cash_movements WHERE event_at>(SELECT effective_at FROM cash_opening WHERE id=1) AND event_at<=NEW.end_at)
BEGIN SELECT RAISE(ABORT,'cash_close_conflict'); END;
CREATE TRIGGER cash_period_no_update BEFORE UPDATE ON cash_period_closes BEGIN SELECT RAISE(ABORT,'cash_close_immutable'); END;
CREATE TRIGGER cash_period_no_delete BEFORE DELETE ON cash_period_closes BEGIN SELECT RAISE(ABORT,'cash_close_immutable'); END;
CREATE TRIGGER cash_guard_order_finance_insert BEFORE INSERT ON order_finance WHEN NEW.state='paid' BEGIN SELECT CASE WHEN NEW.paid_at IS NULL OR NEW.paid_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.payment_ref IS NULL OR length(trim(NEW.payment_ref))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.payment_ref)) THEN RAISE(ABORT,'cash_reference_conflict') END; END;
CREATE TRIGGER cash_guard_order_finance_delete BEFORE DELETE ON order_finance WHEN OLD.state='paid' BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER cash_guard_order_refunds_insert BEFORE INSERT ON order_refunds WHEN 1 BEGIN SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END; END;
CREATE TRIGGER cash_guard_order_refunds_update BEFORE UPDATE ON order_refunds WHEN (1) OR (1) BEGIN
 SELECT CASE WHEN (1) THEN RAISE(ABORT,'cash_movement_immutable') END;
 SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER cash_guard_order_refunds_delete BEFORE DELETE ON order_refunds WHEN 1 BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER cash_guard_completed_refunds_insert BEFORE INSERT ON completed_refunds WHEN 1 BEGIN SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END; END;
CREATE TRIGGER cash_guard_completed_refunds_update BEFORE UPDATE ON completed_refunds WHEN (1) OR (1) BEGIN
 SELECT CASE WHEN (1) THEN RAISE(ABORT,'cash_movement_immutable') END;
 SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER cash_guard_completed_refunds_delete BEFORE DELETE ON completed_refunds WHEN 1 BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER cash_guard_payout_requests_insert BEFORE INSERT ON payout_requests WHEN NEW.state='paid' BEGIN SELECT CASE WHEN NEW.reviewed_at IS NULL OR NEW.reviewed_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END; END;
CREATE TRIGGER cash_guard_payout_requests_update BEFORE UPDATE ON payout_requests WHEN (OLD.state='paid') OR (NEW.state='paid') BEGIN
 SELECT CASE WHEN (OLD.state='paid') THEN RAISE(ABORT,'cash_movement_immutable') END;
 SELECT CASE WHEN NEW.reviewed_at IS NULL OR NEW.reviewed_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER cash_guard_payout_requests_delete BEFORE DELETE ON payout_requests WHEN OLD.state='paid' BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER cash_guard_operating_expenses_insert BEFORE INSERT ON operating_expenses WHEN 1 BEGIN SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END; END;
CREATE TRIGGER cash_guard_operating_expenses_update BEFORE UPDATE ON operating_expenses WHEN (1) OR (1) BEGIN
 SELECT CASE WHEN (1) THEN RAISE(ABORT,'cash_movement_immutable') END;
 SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER cash_guard_operating_expenses_delete BEFORE DELETE ON operating_expenses WHEN 1 BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER cash_guard_supplier_movements_insert BEFORE INSERT ON supplier_movements WHEN NEW.kind IN ('deposit','withdrawal') BEGIN SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END; END;
CREATE TRIGGER cash_guard_supplier_movements_update BEFORE UPDATE ON supplier_movements WHEN (OLD.kind IN ('deposit','withdrawal')) OR (NEW.kind IN ('deposit','withdrawal')) BEGIN
 SELECT CASE WHEN (OLD.kind IN ('deposit','withdrawal')) THEN RAISE(ABORT,'cash_movement_immutable') END;
 SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER cash_guard_supplier_movements_delete BEFORE DELETE ON supplier_movements WHEN OLD.kind IN ('deposit','withdrawal') BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER cash_guard_investor_capital_insert BEFORE INSERT ON investor_capital WHEN 1 BEGIN SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END; END;
CREATE TRIGGER cash_guard_investor_capital_update BEFORE UPDATE ON investor_capital WHEN (1) OR (1) BEGIN
 SELECT CASE WHEN (1) THEN RAISE(ABORT,'cash_movement_immutable') END;
 SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER cash_guard_investor_capital_delete BEFORE DELETE ON investor_capital WHEN 1 BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER cash_guard_investor_distributions_insert BEFORE INSERT ON investor_distributions WHEN 1 BEGIN SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END; END;
CREATE TRIGGER cash_guard_investor_distributions_update BEFORE UPDATE ON investor_distributions WHEN (1) OR (1) BEGIN
 SELECT CASE WHEN (1) THEN RAISE(ABORT,'cash_movement_immutable') END;
 SELECT CASE WHEN NEW.created_at IS NULL OR NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.reference IS NULL OR length(trim(NEW.reference))<4 OR EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER cash_guard_investor_distributions_delete BEFORE DELETE ON investor_distributions WHEN 1 BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER payout_approval_pending BEFORE INSERT ON payout_approvals WHEN NOT EXISTS(SELECT 1 FROM payout_requests WHERE id=NEW.payout_id AND state='pending') BEGIN SELECT RAISE(ABORT,'payout_not_pending'); END;
CREATE TRIGGER payout_approval_no_update BEFORE UPDATE ON payout_approvals BEGIN SELECT RAISE(ABORT,'approval_immutable'); END;
CREATE TRIGGER payout_approval_no_delete BEFORE DELETE ON payout_approvals BEGIN SELECT RAISE(ABORT,'approval_immutable'); END;
CREATE TRIGGER payout_paid_requires_approval BEFORE UPDATE OF state ON payout_requests WHEN NEW.state='paid' AND OLD.state<>'paid' AND NOT EXISTS(SELECT 1 FROM payout_approvals WHERE payout_id=NEW.id) BEGIN SELECT RAISE(ABORT,'payout_approval_required'); END;
CREATE TRIGGER payout_initial_pending BEFORE INSERT ON payout_requests WHEN NEW.state<>'pending' BEGIN SELECT RAISE(ABORT,'payout_initial_pending'); END;
CREATE TRIGGER cash_guard_order_finance_update BEFORE UPDATE ON order_finance WHEN OLD.state='paid' OR NEW.state='paid' BEGIN
 SELECT CASE WHEN OLD.state='paid' THEN RAISE(ABORT,'cash_movement_immutable') END;
 SELECT CASE WHEN NEW.paid_at IS NULL OR NEW.paid_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN NEW.payment_ref IS NULL OR length(trim(NEW.payment_ref))<4 OR (EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.payment_ref)) AND NOT EXISTS(SELECT 1 FROM order_receipts r WHERE r.order_id=NEW.order_id AND r.reference=NEW.payment_ref AND r.created_at=NEW.paid_at AND r.actor_id=NEW.paid_by AND (SELECT SUM(amount) FROM order_receipts WHERE order_id=NEW.order_id)>=NEW.amount)) THEN RAISE(ABORT,'cash_reference_conflict') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM order_receipts WHERE order_id=NEW.order_id) AND (SELECT SUM(amount) FROM order_receipts WHERE order_id=NEW.order_id)<NEW.amount THEN RAISE(ABORT,'payment_incomplete') END;
END;
CREATE TRIGGER receipt_invoice_lock BEFORE UPDATE OF amount,kind ON order_finance
WHEN (OLD.amount<>NEW.amount OR OLD.kind<>NEW.kind) AND EXISTS(SELECT 1 FROM order_receipts WHERE order_id=OLD.order_id)
BEGIN SELECT RAISE(ABORT,'receipt_invoice_locked'); END;
CREATE TRIGGER receipt_apply AFTER INSERT ON order_receipts BEGIN
 UPDATE order_finance SET state='paid',paid_by=NEW.actor_id,paid_at=NEW.created_at,payment_ref=NEW.reference
 WHERE order_id=NEW.order_id AND state='quoted' AND amount<=(SELECT SUM(amount) FROM order_receipts WHERE order_id=NEW.order_id);
 DELETE FROM payment_claims WHERE order_id=NEW.order_id AND reference=NEW.reference AND amount=NEW.amount;
END;
CREATE TRIGGER receipt_no_update BEFORE UPDATE ON order_receipts BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER receipt_no_delete BEFORE DELETE ON order_receipts BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER partial_cancel_guard BEFORE UPDATE OF status ON orders
WHEN NEW.status='cancelled' AND OLD.status<>NEW.status AND EXISTS(SELECT 1 FROM order_finance f JOIN order_payment_totals p ON p.order_id=f.order_id WHERE f.order_id=OLD.id AND f.state='quoted' AND p.received>p.partial_returned)
BEGIN SELECT RAISE(ABORT,'partial_refund_required'); END;
CREATE TRIGGER partial_refund_cancel AFTER INSERT ON receipt_refunds WHEN NEW.kind='partial_cancel' BEGIN UPDATE orders SET status='cancelled',updated_at=NEW.created_at WHERE id=NEW.order_id; END;
CREATE TRIGGER receipt_refund_no_update BEFORE UPDATE ON receipt_refunds BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER receipt_refund_no_delete BEFORE DELETE ON receipt_refunds BEGIN SELECT RAISE(ABORT,'cash_movement_immutable'); END;
CREATE TRIGGER ticket_closure_checkout_fence BEFORE INSERT ON orders
 WHEN EXISTS(SELECT 1 FROM ticket_closure_fences f WHERE f.customer_id=NEW.customer_id AND f.closed_at IS NULL)
 BEGIN SELECT RAISE(ABORT,'ticket_closure_pending'); END;
CREATE TRIGGER ticket_closure_no_relink BEFORE INSERT ON order_ticket_links
 WHEN EXISTS(SELECT 1 FROM ticket_closure_fences f WHERE f.guild_id=NEW.guild_id AND (f.channel_id=NEW.channel_id OR f.ticket_id=NEW.ticket_id))
 BEGIN SELECT RAISE(ABORT,'ticket_closure_relink'); END;
CREATE TRIGGER seller_fee_guard BEFORE INSERT ON seller_order_fees
WHEN NOT EXISTS(SELECT 1 FROM order_finance f JOIN orders o ON o.id=f.order_id WHERE f.order_id=NEW.order_id AND f.kind='seller' AND NEW.amount<=f.amount AND o.status IN ('claimed','confirmed','processing'))
BEGIN SELECT RAISE(ABORT,'seller_fee_invalid'); END;
CREATE TRIGGER seller_fee_no_update BEFORE UPDATE ON seller_order_fees BEGIN SELECT RAISE(ABORT,'seller_fee_immutable'); END;
CREATE TRIGGER seller_fee_no_delete BEFORE DELETE ON seller_order_fees BEGIN SELECT RAISE(ABORT,'seller_fee_immutable'); END;
CREATE TRIGGER seller_fee_invoice_guard BEFORE UPDATE OF amount ON order_finance
WHEN EXISTS(SELECT 1 FROM seller_order_fees WHERE order_id=OLD.order_id AND amount>NEW.amount)
BEGIN SELECT RAISE(ABORT,'seller_fee_exceeds_invoice'); END;
CREATE TRIGGER seller_fee_before_complete BEFORE UPDATE OF status ON orders
WHEN NEW.status='completed' AND OLD.status<>NEW.status AND EXISTS(SELECT 1 FROM order_finance WHERE order_id=NEW.id AND kind='seller')
 AND NOT EXISTS(SELECT 1 FROM seller_order_fees WHERE order_id=NEW.id)
BEGIN SELECT RAISE(ABORT,'seller_fee_required'); END;
CREATE TRIGGER seller_settlement_complete AFTER UPDATE OF status ON orders
WHEN NEW.status='completed' AND OLD.status<>NEW.status
BEGIN INSERT INTO seller_settlements SELECT NEW.id,NEW.assigned_to,'seller',f.amount,s.amount,f.amount-s.amount,NEW.updated_at FROM order_finance f JOIN seller_order_fees s ON s.order_id=f.order_id WHERE f.order_id=NEW.id AND f.kind='seller' AND f.state='paid'; END;
CREATE TRIGGER seller_settlement_no_update BEFORE UPDATE ON seller_settlements BEGIN SELECT RAISE(ABORT,'settlement_immutable'); END;
CREATE TRIGGER seller_settlement_no_delete BEFORE DELETE ON seller_settlements BEGIN SELECT RAISE(ABORT,'settlement_immutable'); END;
CREATE TRIGGER payout_balance_guard BEFORE INSERT ON payout_requests
WHEN NEW.amount>(SELECT COALESCE(SUM(worker_share),0) FROM all_order_settlements WHERE worker_id=NEW.worker_id)-(SELECT COALESCE(SUM(amount),0) FROM payout_requests WHERE worker_id=NEW.worker_id AND state IN ('pending','paid'))
BEGIN SELECT RAISE(ABORT,'insufficient_balance'); END;
CREATE TRIGGER cost_basis_guard BEFORE INSERT ON order_cost_basis
WHEN NOT EXISTS(SELECT 1 FROM orders WHERE id=NEW.order_id AND status IN ('claimed','confirmed','processing','completed'))
BEGIN SELECT RAISE(ABORT,'cost_basis_invalid'); END;
CREATE TRIGGER cost_basis_no_update BEFORE UPDATE ON order_cost_basis BEGIN SELECT RAISE(ABORT,'cost_basis_immutable'); END;
CREATE TRIGGER cost_basis_no_delete BEFORE DELETE ON order_cost_basis BEGIN SELECT RAISE(ABORT,'cost_basis_immutable'); END;
CREATE TRIGGER investor_post_policy_guard BEFORE INSERT ON investor_post_policies
WHEN NOT EXISTS(SELECT 1 FROM investor_capital c JOIN investor_attestations a ON a.capital_id=c.id WHERE c.id=NEW.capital_id AND c.amount=(SELECT COALESCE(SUM(principal_return),0) FROM investor_distributions WHERE capital_id=c.id))
BEGIN SELECT RAISE(ABORT,'investor_not_repaid'); END;
CREATE TRIGGER investor_policy_conflict BEFORE INSERT ON investor_post_policies
WHEN NEW.investor_percent>0 AND (EXISTS(SELECT 1 FROM investor_post_policies WHERE capital_id<>NEW.capital_id AND investor_percent>0) OR EXISTS(SELECT 1 FROM investor_capital c WHERE c.id<>NEW.capital_id AND c.amount>(SELECT COALESCE(SUM(principal_return),0) FROM investor_distributions WHERE capital_id=c.id)))
BEGIN SELECT RAISE(ABORT,'investor_policy_conflict'); END;
CREATE TRIGGER investor_capital_policy_conflict BEFORE INSERT ON investor_capital
WHEN EXISTS(SELECT 1 FROM investor_post_policies WHERE investor_percent>0)
BEGIN SELECT RAISE(ABORT,'investor_policy_conflict'); END;
CREATE TRIGGER investor_post_policy_no_update BEFORE UPDATE ON investor_post_policies BEGIN SELECT RAISE(ABORT,'policy_immutable'); END;
CREATE TRIGGER investor_post_policy_no_delete BEFORE DELETE ON investor_post_policies BEGIN SELECT RAISE(ABORT,'policy_immutable'); END;
CREATE TRIGGER investor_distribution_post_guard BEFORE INSERT ON investor_distributions
WHEN (SELECT amount FROM investor_capital WHERE id=NEW.capital_id)=(SELECT COALESCE(SUM(principal_return),0) FROM investor_distributions WHERE capital_id=NEW.capital_id)
AND NOT EXISTS(SELECT 1 FROM investor_post_policies p WHERE p.capital_id=NEW.capital_id AND p.investor_percent>0 AND NEW.principal_return=0 AND NEW.investor_share=(NEW.profit*p.investor_percent)/100)
BEGIN SELECT RAISE(ABORT,'post_repayment_policy_required'); END;
CREATE TRIGGER bonus_expense_guard BEFORE INSERT ON investor_noncash_bonuses
WHEN NEW.expense_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM operating_expenses WHERE id=NEW.expense_id AND amount<=NEW.value_amount)
BEGIN SELECT RAISE(ABORT,'bonus_expense_invalid'); END;
CREATE TRIGGER bonus_no_update BEFORE UPDATE ON investor_noncash_bonuses BEGIN SELECT RAISE(ABORT,'bonus_immutable'); END;
CREATE TRIGGER bonus_no_delete BEFORE DELETE ON investor_noncash_bonuses BEGIN SELECT RAISE(ABORT,'bonus_immutable'); END;
CREATE TRIGGER bonus_single_set_budget BEFORE INSERT ON investor_noncash_bonuses
WHEN NEW.quantity<>1 OR NEW.value_amount>=1000000
BEGIN SELECT RAISE(ABORT,'bonus_set_budget_invalid'); END;
CREATE TRIGGER suspension_revoke_sessions AFTER INSERT ON account_suspensions
BEGIN
 DELETE FROM sessions WHERE user_id=NEW.user_id;
END;
CREATE TRIGGER suspended_session_insert BEFORE INSERT ON sessions
WHEN EXISTS(SELECT 1 FROM account_suspensions WHERE user_id=NEW.user_id)
BEGIN SELECT RAISE(ABORT,'account_suspended'); END;
CREATE TRIGGER suspended_session_update BEFORE UPDATE ON sessions
WHEN EXISTS(SELECT 1 FROM account_suspensions WHERE user_id=NEW.user_id)
BEGIN SELECT RAISE(ABORT,'account_suspended'); END;
CREATE TRIGGER direct_invoice_lock BEFORE UPDATE OF amount,kind,quoted_by ON order_finance
WHEN (OLD.amount<>NEW.amount OR OLD.kind<>NEW.kind OR OLD.quoted_by<>NEW.quoted_by) AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=OLD.order_id AND a.action='invoice:direct_checkout')
BEGIN SELECT RAISE(ABORT,'direct_invoice_locked'); END;
CREATE TRIGGER checkout_charge_guard BEFORE INSERT ON checkout_fee_charges
WHEN NOT EXISTS(SELECT 1 FROM checkout_items i JOIN checkout_groups g ON g.id=i.checkout_id JOIN orders o ON o.id=i.order_id WHERE i.checkout_id=NEW.checkout_id AND o.id=NEW.order_id AND o.customer_id=g.customer_id AND o.status='requested')
 OR EXISTS(SELECT 1 FROM checkout_items i JOIN order_finance f ON f.order_id=i.order_id WHERE i.checkout_id=NEW.checkout_id)
BEGIN SELECT RAISE(ABORT,'checkout_charge_invalid'); END;
CREATE TRIGGER checkout_charge_audit AFTER INSERT ON checkout_fee_charges
BEGIN INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(NEW.actor_id,'checkout:service_fee',NEW.order_id,NEW.created_at); END;
CREATE TRIGGER checkout_charge_no_update BEFORE UPDATE ON checkout_fee_charges BEGIN SELECT RAISE(ABORT,'checkout_charge_immutable'); END;
CREATE TRIGGER checkout_charge_no_delete BEFORE DELETE ON checkout_fee_charges BEGIN SELECT RAISE(ABORT,'checkout_charge_immutable'); END;
CREATE TRIGGER checkout_charge_seller_guard BEFORE INSERT ON seller_order_fees
WHEN NEW.amount>(SELECT base_amount FROM checkout_charge_components WHERE order_id=NEW.order_id)
BEGIN SELECT RAISE(ABORT,'seller_fee_exceeds_base'); END;
CREATE TRIGGER checkout_charge_invoice_guard BEFORE INSERT ON order_finance
WHEN EXISTS(SELECT 1 FROM checkout_fee_charges WHERE order_id=NEW.order_id)
AND NEW.amount-500<1
BEGIN SELECT RAISE(ABORT,'checkout_charge_base_invalid'); END;
CREATE TRIGGER checkout_charge_invoice_update_guard BEFORE UPDATE OF amount,kind ON order_finance
WHEN EXISTS(SELECT 1 FROM checkout_fee_charges WHERE order_id=NEW.order_id)
AND (NEW.amount-500<1 OR EXISTS(SELECT 1 FROM seller_order_fees WHERE order_id=NEW.order_id AND amount>NEW.amount-500))
BEGIN SELECT RAISE(ABORT,'checkout_charge_base_invalid'); END;
CREATE TRIGGER order_handoff_apply AFTER INSERT ON order_worker_handoffs BEGIN
 UPDATE orders SET assigned_to=NEW.to_worker,updated_at=NEW.created_at WHERE id=NEW.order_id AND assigned_to=NEW.from_worker;
 INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(NEW.actor_id,'order:handoff',NEW.order_id,NEW.created_at);
END;
CREATE TRIGGER order_handoff_no_update BEFORE UPDATE ON order_worker_handoffs BEGIN SELECT RAISE(ABORT,'handoff_immutable'); END;
CREATE TRIGGER order_handoff_no_delete BEFORE DELETE ON order_worker_handoffs BEGIN SELECT RAISE(ABORT,'handoff_immutable'); END;
CREATE TRIGGER order_handoff_assignment_guard BEFORE UPDATE OF assigned_to ON orders
WHEN OLD.assigned_to IS NOT NEW.assigned_to AND EXISTS(SELECT 1 FROM order_worker_handoffs WHERE order_id=OLD.id)
AND NOT EXISTS(SELECT 1 FROM order_worker_handoffs h WHERE h.id=(SELECT MAX(id) FROM order_worker_handoffs WHERE order_id=OLD.id) AND h.from_worker=OLD.assigned_to AND h.to_worker=NEW.assigned_to)
BEGIN SELECT RAISE(ABORT,'handoff_assignment_locked'); END;
CREATE TRIGGER order_settlement_after_completion AFTER UPDATE OF status ON orders
WHEN NEW.status<>OLD.status AND NEW.status='completed'
BEGIN
 INSERT INTO order_settlements(order_id,worker_id,kind,gross,worker_share,owner_share,created_at)
 SELECT NEW.id,NEW.assigned_to,f.kind,f.amount,
 CASE f.kind WHEN 'joki' THEN (c.base_amount*COALESCE((SELECT h.worker_percent FROM order_worker_handoffs h WHERE h.order_id=NEW.id AND h.to_worker=NEW.assigned_to ORDER BY h.id DESC LIMIT 1),60))/100 ELSE MIN(10000,c.base_amount) END,
 f.amount-CASE f.kind WHEN 'joki' THEN (c.base_amount*COALESCE((SELECT h.worker_percent FROM order_worker_handoffs h WHERE h.order_id=NEW.id AND h.to_worker=NEW.assigned_to ORDER BY h.id DESC LIMIT 1),60))/100 ELSE MIN(10000,c.base_amount) END,NEW.updated_at
 FROM order_finance f JOIN checkout_charge_components c ON c.order_id=f.order_id
 WHERE f.order_id=NEW.id AND f.state='paid' AND f.kind IN ('joki','other');
END;
CREATE TRIGGER receipt_guard BEFORE INSERT ON order_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM order_finance f JOIN orders o ON o.id=f.order_id WHERE f.order_id=NEW.order_id AND ((f.state='quoted' AND (o.status IN ('claimed','confirmed','processing') OR (o.status='requested' AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout')))) OR (f.state='paid' AND o.status IN ('requested','claimed','confirmed','processing','completed')))) THEN RAISE(ABORT,'receipt_not_allowed') END;
 SELECT CASE WHEN NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
 SELECT CASE WHEN NEW.amount+COALESCE((SELECT received FROM order_payment_totals WHERE order_id=NEW.order_id),0)>999999999 THEN RAISE(ABORT,'receipt_limit') END;
END;
CREATE TRIGGER direct_correction_guard_v28 BEFORE INSERT ON order_receipts
WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout')
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout') AND NOT EXISTS(SELECT 1 FROM order_finance f JOIN payment_claims c ON c.order_id=f.order_id WHERE f.order_id=NEW.order_id AND f.state='quoted' AND f.quoted_by=NEW.actor_id AND substr(NEW.reference,1,6)<>'proof:' AND c.amount=f.amount-COALESCE((SELECT received FROM order_payment_totals WHERE order_id=f.order_id),0) AND c.amount>0 AND substr(c.reference,1,6)='proof:' AND length(c.reference)=70 AND substr(c.reference,7) NOT GLOB '*[^0-9a-f]*' AND NOT EXISTS(SELECT 1 FROM audit_events p WHERE p.target_id=f.order_id AND p.action='payment:proof_consumed:'||c.reference) AND EXISTS(SELECT 1 FROM order_attachments x WHERE x.order_id=f.order_id AND x.actor_id=c.customer_id AND x.kind='payment')) THEN RAISE(ABORT,'direct_correction_proof_required') END;
 INSERT INTO audit_events(actor_id,action,target_id,created_at)
 SELECT NEW.actor_id,'payment:proof_consumed:'||c.reference,NEW.order_id,NEW.created_at
 FROM payment_claims c WHERE c.order_id=NEW.order_id;
END;
CREATE TRIGGER direct_payment_claim_guard BEFORE INSERT ON payment_claims
WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout')
 AND NOT EXISTS(SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id JOIN order_payment_totals p ON p.order_id=f.order_id
 WHERE o.id=NEW.order_id AND o.customer_id=NEW.customer_id AND o.status IN ('requested','claimed','confirmed')
 AND f.state='quoted' AND NEW.amount=f.amount-p.received AND NEW.amount>0
 AND substr(NEW.reference,1,6)='proof:' AND length(NEW.reference)=70 AND substr(NEW.reference,7) NOT GLOB '*[^0-9a-f]*'
 AND NOT EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='payment:proof_consumed:'||NEW.reference)
 AND EXISTS(SELECT 1 FROM order_attachments x WHERE x.order_id=o.id AND x.actor_id=NEW.customer_id AND x.kind='payment'))
BEGIN SELECT RAISE(ABORT,'direct_payment_proof_required'); END;
CREATE TRIGGER direct_payment_claim_clear AFTER INSERT ON order_receipts
WHEN EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=NEW.order_id AND a.action='invoice:direct_checkout')
BEGIN DELETE FROM payment_claims WHERE order_id=NEW.order_id; END;
CREATE TRIGGER receipt_refund_guard BEFORE INSERT ON receipt_refunds BEGIN
 SELECT CASE WHEN NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=trim(NEW.reference)) THEN RAISE(ABORT,'cash_reference_conflict') END;
 SELECT CASE WHEN NEW.kind='overpayment' AND NOT EXISTS(SELECT 1 FROM order_payment_totals p WHERE p.order_id=NEW.order_id AND NEW.amount<=p.received-p.invoice_amount-p.excess_returned) THEN RAISE(ABORT,'refund_limit') END;
 SELECT CASE WHEN NEW.kind='partial_cancel' AND NOT EXISTS(SELECT 1 FROM order_payment_totals p JOIN orders o ON o.id=p.order_id JOIN order_finance f ON f.order_id=p.order_id WHERE p.order_id=NEW.order_id AND f.state='quoted' AND (o.status IN ('claimed','confirmed','processing') OR (o.status='requested' AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout'))) AND NOT EXISTS(SELECT 1 FROM payment_claims c WHERE c.order_id=o.id) AND p.received>0 AND NEW.amount=p.received-p.partial_returned) THEN RAISE(ABORT,'refund_limit') END;
END;
CREATE TRIGGER order_handoff_policy_v28 BEFORE INSERT ON order_worker_handoffs
WHEN EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=NEW.order_id AND f.kind='joki') AND NEW.worker_percent<>40
BEGIN SELECT RAISE(ABORT,'handoff_policy_mismatch'); END;
CREATE TRIGGER seller_rate_no_update BEFORE UPDATE ON seller_rate_versions BEGIN SELECT RAISE(ABORT,'seller_rate_immutable'); END;
CREATE TRIGGER seller_rate_no_delete BEFORE DELETE ON seller_rate_versions BEGIN SELECT RAISE(ABORT,'seller_rate_immutable'); END;
CREATE TRIGGER seller_program_no_update BEFORE UPDATE ON seller_program_versions BEGIN SELECT RAISE(ABORT,'seller_program_immutable'); END;
CREATE TRIGGER seller_program_no_delete BEFORE DELETE ON seller_program_versions BEGIN SELECT RAISE(ABORT,'seller_program_immutable'); END;
CREATE TRIGGER seller_attribution_no_update BEFORE UPDATE ON seller_sale_attributions BEGIN SELECT RAISE(ABORT,'seller_attribution_immutable'); END;
CREATE TRIGGER seller_attribution_no_delete BEFORE DELETE ON seller_sale_attributions BEGIN SELECT RAISE(ABORT,'seller_attribution_immutable'); END;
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
CREATE TRIGGER seller_commission_review_guard BEFORE INSERT ON seller_commission_reviews
 WHEN NOT EXISTS(SELECT 1 FROM seller_commission_review_ready v WHERE v.order_id=NEW.order_id AND v.seller_id=NEW.seller_id AND v.base_amount=NEW.base_amount AND v.rate_bps=NEW.rate_bps AND v.exact_commission=NEW.commission AND NEW.created_at>=v.attributed_at)
 BEGIN SELECT RAISE(ABORT,'seller_commission_not_reviewable'); END;
CREATE TRIGGER seller_commission_review_no_update BEFORE UPDATE ON seller_commission_reviews BEGIN SELECT RAISE(ABORT,'seller_commission_review_immutable'); END;
CREATE TRIGGER seller_commission_review_no_delete BEFORE DELETE ON seller_commission_reviews BEGIN SELECT RAISE(ABORT,'seller_commission_review_immutable'); END;
CREATE TRIGGER seller_earning_guard BEFORE INSERT ON seller_earning_entries
WHEN NOT EXISTS(SELECT 1 FROM seller_commission_reviews r JOIN seller_commission_review_ready q ON q.order_id=r.order_id WHERE r.order_id=NEW.order_id AND r.seller_id=NEW.seller_id AND r.commission=NEW.amount AND q.exact_commission=r.commission AND NEW.created_at>=r.created_at)
BEGIN SELECT RAISE(ABORT,'seller_earning_not_eligible'); END;
CREATE TRIGGER seller_earning_no_update BEFORE UPDATE ON seller_earning_entries BEGIN SELECT RAISE(ABORT,'seller_earning_immutable'); END;
CREATE TRIGGER seller_earning_no_delete BEFORE DELETE ON seller_earning_entries BEGIN SELECT RAISE(ABORT,'seller_earning_immutable'); END;
CREATE TRIGGER seller_payout_consumed_no_update BEFORE UPDATE ON seller_payout_consumed BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_payout_consumed_no_delete BEFORE DELETE ON seller_payout_consumed BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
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
CREATE TRIGGER seller_candidate_investor_distribution_hold BEFORE INSERT ON investor_distributions
BEGIN SELECT RAISE(ABORT,'investor_candidate_hold'); END;
CREATE TRIGGER seller_payout_consumed_guard BEFORE INSERT ON seller_payout_consumed
WHEN NOT EXISTS(SELECT 1 FROM seller_payout_receipts t JOIN seller_payout_intents i ON i.id=t.intent_id WHERE t.intent_id=NEW.intent_id AND i.order_id=NEW.order_id AND t.amount=NEW.amount)
BEGIN SELECT RAISE(ABORT,'seller_payout_consumed_invalid'); END;
CREATE TRIGGER seller_manual_payout_guard BEFORE INSERT ON seller_payout_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM seller_manual_payout_ready q WHERE q.intent_id=NEW.intent_id AND q.amount=NEW.amount AND NEW.transferred_at>=q.approved_at) THEN RAISE(ABORT,'seller_manual_payout_not_eligible') END;
 SELECT CASE WHEN NEW.transferred_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=NEW.reference) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER seller_manual_payout_no_update BEFORE UPDATE ON seller_payout_receipts BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_manual_payout_no_delete BEFORE DELETE ON seller_payout_receipts BEGIN SELECT RAISE(ABORT,'seller_payout_immutable'); END;
CREATE TRIGGER seller_manual_payout_consume AFTER INSERT ON seller_payout_receipts
BEGIN INSERT INTO seller_payout_consumed(order_id,intent_id,amount) SELECT order_id,NEW.intent_id,NEW.amount FROM seller_payout_intents WHERE id=NEW.intent_id; END;
CREATE TRIGGER catalog_product_registry_insert_guard BEFORE INSERT ON catalog_product_registry
WHEN NEW.revision<>1 OR NEW.state<>'draft' OR NEW.created_at<>NEW.updated_at
BEGIN SELECT RAISE(ABORT,'catalog_product_initial_state'); END;
CREATE TRIGGER catalog_product_registry_update_guard BEFORE UPDATE ON catalog_product_registry
WHEN NEW.service_id<>OLD.service_id OR NEW.kind<>OLD.kind OR NEW.created_at<>OLD.created_at OR NEW.updated_at<OLD.updated_at OR NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'catalog_product_revision'); END;
CREATE TRIGGER catalog_product_registry_no_delete BEFORE DELETE ON catalog_product_registry
BEGIN SELECT RAISE(ABORT,'catalog_product_archive_required'); END;
CREATE TRIGGER catalog_inventory_insert_guard BEFORE INSERT ON catalog_inventory
WHEN NEW.on_hand<(SELECT COALESCE(SUM(quantity),0) FROM orders WHERE service_id=NEW.service_id AND status IN ('requested','claimed','confirmed','processing'))
BEGIN SELECT RAISE(ABORT,'catalog_stock_below_reserved'); END;
CREATE TRIGGER catalog_inventory_update_guard BEFORE UPDATE ON catalog_inventory
WHEN NEW.service_id<>OLD.service_id OR NEW.on_hand<(SELECT COALESCE(SUM(quantity),0) FROM orders WHERE service_id=OLD.service_id AND status IN ('requested','claimed','confirmed','processing'))
BEGIN SELECT RAISE(ABORT,'catalog_stock_below_reserved'); END;
CREATE TRIGGER catalog_inventory_no_delete BEFORE DELETE ON catalog_inventory
BEGIN SELECT RAISE(ABORT,'catalog_stock_tracking_immutable'); END;
CREATE TRIGGER catalog_inventory_order_guard BEFORE INSERT ON orders
WHEN EXISTS(SELECT 1 FROM catalog_inventory_availability WHERE service_id=NEW.service_id AND available<NEW.quantity)
BEGIN SELECT RAISE(ABORT,'catalog_stock_unavailable'); END;
CREATE TRIGGER catalog_inventory_order_identity_guard BEFORE UPDATE OF service_id,quantity ON orders
WHEN (NEW.service_id<>OLD.service_id OR NEW.quantity<>OLD.quantity) AND EXISTS(SELECT 1 FROM catalog_inventory WHERE service_id IN (OLD.service_id,NEW.service_id))
BEGIN SELECT RAISE(ABORT,'catalog_stock_order_identity_immutable'); END;
CREATE TRIGGER catalog_inventory_terminal_guard BEFORE UPDATE OF status ON orders
WHEN OLD.status IN ('completed','cancelled') AND NEW.status<>OLD.status AND EXISTS(SELECT 1 FROM catalog_inventory WHERE service_id=OLD.service_id)
BEGIN SELECT RAISE(ABORT,'catalog_stock_terminal_immutable'); END;
CREATE TRIGGER catalog_inventory_consume AFTER UPDATE OF status ON orders
WHEN OLD.status IN ('requested','claimed','confirmed','processing') AND NEW.status='completed'
BEGIN UPDATE catalog_inventory SET on_hand=on_hand-NEW.quantity WHERE service_id=NEW.service_id; END;
CREATE TRIGGER catalog_image_insert_budget BEFORE INSERT ON catalog_product_images
WHEN (SELECT COALESCE(SUM(length(bytes)),0) FROM catalog_product_images WHERE service_id<>NEW.service_id)+length(NEW.bytes)>16777216
BEGIN SELECT RAISE(ABORT,'catalog_image_budget'); END;
CREATE TRIGGER catalog_image_update_budget BEFORE UPDATE ON catalog_product_images
WHEN NEW.service_id<>OLD.service_id OR (SELECT COALESCE(SUM(length(bytes)),0) FROM catalog_product_images WHERE service_id<>OLD.service_id)+length(NEW.bytes)>16777216
BEGIN SELECT RAISE(ABORT,'catalog_image_budget'); END;
CREATE TRIGGER order_handoff_guard BEFORE INSERT ON order_worker_handoffs BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM orders o JOIN order_finance f ON f.order_id=o.id
  JOIN users u ON u.id=NEW.to_worker JOIN worker_presence p ON p.worker_id=u.id
  WHERE o.id=NEW.order_id AND o.assigned_to=NEW.from_worker
  AND o.status IN ('claimed','confirmed','processing') AND f.state='paid'
  AND o.customer_id NOT IN (NEW.to_worker,NEW.actor_id)
  AND (NEW.worker_percent=60 OR f.kind='joki')
  AND u.role='worker' AND p.available=1 AND p.updated_at>NEW.created_at-14400 AND p.updated_at<=NEW.created_at
  AND NOT EXISTS(SELECT 1 FROM account_suspensions WHERE user_id IN (NEW.actor_id,NEW.to_worker))
  AND NOT EXISTS(SELECT 1 FROM orders b WHERE b.assigned_to=NEW.to_worker AND b.status IN ('claimed','confirmed','processing'))
  AND NOT EXISTS(SELECT 1 FROM order_worker_handoffs h WHERE h.order_id=o.id AND h.from_worker=NEW.to_worker)
  AND NOT EXISTS(SELECT 1 FROM order_ticket_links l JOIN ticket_closure_fences x ON x.guild_id=l.guild_id AND (x.channel_id=l.channel_id OR x.ticket_id=l.ticket_id) WHERE l.order_id=o.id)
  AND NEW.previous_evidence IS (SELECT evidence FROM order_work WHERE order_id=o.id AND worker_id=NEW.from_worker)
  AND NEW.previous_evidence_at IS (SELECT submitted_at FROM order_work WHERE order_id=o.id AND worker_id=NEW.from_worker)
 ) THEN RAISE(ABORT,'handoff_ineligible') END;
END;
CREATE TRIGGER worker_management_active_guard BEFORE INSERT ON management_grants
WHEN EXISTS(SELECT 1 FROM orders WHERE assigned_to=NEW.user_id AND status IN ('claimed','confirmed','processing'))
 AND NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND role='worker')
BEGIN SELECT RAISE(ABORT,'worker_has_active_orders'); END;
CREATE TRIGGER rental_on_demand_policy_no_update BEFORE UPDATE ON rental_on_demand_policy WHEN NEW.service_id<>OLD.service_id BEGIN SELECT RAISE(ABORT,'rental_policy_identity_immutable'); END;
CREATE TRIGGER rental_on_demand_policy_no_delete BEFORE DELETE ON rental_on_demand_policy BEGIN SELECT RAISE(ABORT,'rental_policy_immutable'); END;
CREATE TRIGGER rental_on_demand_orders_no_update BEFORE UPDATE ON rental_on_demand_orders BEGIN SELECT RAISE(ABORT,'rental_fulfillment_immutable'); END;
CREATE TRIGGER rental_on_demand_orders_no_delete BEFORE DELETE ON rental_on_demand_orders BEGIN SELECT RAISE(ABORT,'rental_fulfillment_immutable'); END;
CREATE TRIGGER rental_order_capacity BEFORE INSERT ON orders
WHEN COALESCE((SELECT enabled FROM rental_on_demand_policy WHERE service_id=NEW.service_id),0)=0
 AND EXISTS(SELECT 1 FROM rental_capacity WHERE service_id=NEW.service_id)
 AND NEW.quantity>(SELECT units FROM rental_capacity WHERE service_id=NEW.service_id)-(SELECT COALESCE(SUM(units),0) FROM rental_reservations WHERE service_id=NEW.service_id AND (release_at IS NULL OR release_at>unixepoch()))
BEGIN SELECT RAISE(ABORT,'rental_stock_unavailable'); END;
CREATE TRIGGER rental_capacity_required BEFORE INSERT ON orders
WHEN NEW.service_id IN ('cherax-rental-standard','cherax-rental-premium')
 AND COALESCE((SELECT enabled FROM rental_on_demand_policy WHERE service_id=NEW.service_id),0)=0
 AND NOT EXISTS(SELECT 1 FROM rental_capacity WHERE service_id=NEW.service_id)
BEGIN SELECT RAISE(ABORT,'rental_stock_unavailable'); END;
CREATE TRIGGER rental_reserve AFTER INSERT ON orders
WHEN EXISTS(SELECT 1 FROM rental_capacity WHERE service_id=NEW.service_id)
 AND COALESCE((SELECT enabled FROM rental_on_demand_policy WHERE service_id=NEW.service_id),0)=0
BEGIN INSERT INTO rental_reservations(order_id,service_id,units) VALUES(NEW.id,NEW.service_id,NEW.quantity); END;
CREATE TRIGGER rental_on_demand_record AFTER INSERT ON orders
WHEN NEW.service_id IN ('cherax-rental-standard','cherax-rental-premium') AND COALESCE((SELECT enabled FROM rental_on_demand_policy WHERE service_id=NEW.service_id),0)=1
BEGIN INSERT INTO rental_on_demand_orders(order_id,service_id,units,accepted_at,fulfillment_reference) SELECT NEW.id,NEW.service_id,NEW.quantity,NEW.created_at,fulfillment_reference FROM rental_on_demand_policy WHERE service_id=NEW.service_id; END;
CREATE TRIGGER rental_on_demand_identity_guard BEFORE UPDATE OF service_id,quantity ON orders
WHEN (NEW.service_id<>OLD.service_id OR NEW.quantity<>OLD.quantity) AND EXISTS(SELECT 1 FROM rental_on_demand_orders WHERE order_id=OLD.id)
BEGIN SELECT RAISE(ABORT,'rental_fulfillment_immutable'); END;
DROP TABLE "__low_invoice_copy_0";
DROP TABLE "__low_invoice_copy_1";
DROP TABLE "__low_invoice_copy_2";
DROP TABLE "__low_invoice_copy_3";
DROP TABLE "__low_invoice_copy_4";
DROP TABLE "__low_invoice_guard";
CREATE VIEW low_invoice_schema_v31 AS SELECT 31 AS version;
