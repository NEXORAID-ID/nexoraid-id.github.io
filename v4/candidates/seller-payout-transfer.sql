-- ISOLATED CANDIDATE ONLY. Never apply to production without explicit approval.
-- A recorded synthetic transfer is distinct from reservation approval.
-- Install the shared exclusive-mode guard FIRST. A second payout mode fails
-- before creating tables or replacing cash_movements, even on non-atomic SQL replay.
CREATE TRIGGER seller_payout_consumed_guard BEFORE INSERT ON seller_payout_consumed
WHEN NOT EXISTS(SELECT 1 FROM seller_payout_transfers t JOIN seller_payout_intents i ON i.id=t.intent_id WHERE t.intent_id=NEW.intent_id AND i.order_id=NEW.order_id AND t.amount=NEW.amount)
BEGIN SELECT RAISE(ABORT,'seller_payout_consumed_invalid'); END;
CREATE TABLE seller_payout_transfers(
 intent_id TEXT PRIMARY KEY REFERENCES seller_payout_intents(id),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0),
 reference TEXT NOT NULL UNIQUE CHECK(length(trim(reference)) BETWEEN 4 AND 80 AND reference=trim(reference)),
 actor_id TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer' AND created_at>=0)
);
CREATE VIEW seller_payout_transfer_ready AS
 SELECT i.id AS intent_id,i.order_id,i.seller_id,i.amount,d.created_at AS approved_at
 FROM seller_payout_intents i JOIN seller_payout_decisions d ON d.intent_id=i.id AND d.decision='approved'
 JOIN seller_payout_balance e ON e.order_id=i.order_id AND e.seller_id=i.seller_id
 WHERE e.payable_amount=i.amount AND e.payable_amount>0 AND NOT EXISTS(SELECT 1 FROM seller_payout_transfers t WHERE t.intent_id=i.id);
CREATE VIEW seller_payout_transfer_history AS
 SELECT i.id AS intent_id,i.order_id,i.seller_id,t.amount,t.created_at,CASE WHEN e.facts_valid<>1 OR t.amount<>e.net_commission THEN 1 ELSE 0 END AS reconciliation_required,MAX(0,t.amount-e.net_commission) AS overpaid_amount
 FROM seller_payout_transfers t JOIN seller_payout_intents i ON i.id=t.intent_id
 JOIN seller_payout_balance e ON e.order_id=i.order_id;
-- Existing cash guards and closing calculations see the synthetic transfer too.
DROP VIEW cash_movements;
CREATE VIEW cash_movements AS
 SELECT id,kind,delta,reference,event_at FROM cash_order_movements
 UNION ALL SELECT id,kind,delta,reference,event_at FROM cash_business_movements
 UNION ALL SELECT 'seller-payout:'||intent_id,'seller:payout',-amount,reference,created_at FROM seller_payout_transfers;
CREATE TRIGGER seller_payout_transfer_guard BEFORE INSERT ON seller_payout_transfers BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM seller_payout_transfer_ready q WHERE q.intent_id=NEW.intent_id AND q.amount=NEW.amount AND NEW.created_at>=q.approved_at) THEN RAISE(ABORT,'seller_transfer_not_eligible') END;
 SELECT CASE WHEN NEW.created_at<=COALESCE((SELECT MAX(end_at) FROM cash_period_closes),-1) THEN RAISE(ABORT,'cash_period_closed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=NEW.reference) THEN RAISE(ABORT,'cash_reference_conflict') END;
END;
CREATE TRIGGER seller_payout_transfer_no_update BEFORE UPDATE ON seller_payout_transfers BEGIN SELECT RAISE(ABORT,'seller_transfer_immutable'); END;
CREATE TRIGGER seller_payout_transfer_no_delete BEFORE DELETE ON seller_payout_transfers BEGIN SELECT RAISE(ABORT,'seller_transfer_immutable'); END;

-- Persist one consumption marker atomically with the synthetic cash record.
CREATE TRIGGER seller_payout_transfer_consume AFTER INSERT ON seller_payout_transfers
BEGIN INSERT INTO seller_payout_consumed(order_id,intent_id,amount) SELECT order_id,NEW.intent_id,NEW.amount FROM seller_payout_intents WHERE id=NEW.intent_id; END;
