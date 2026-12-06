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
