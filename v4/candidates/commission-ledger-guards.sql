-- Candidate only; do not apply to live D1 until migration and restore gates pass.
-- Preserve existing rows, including historic amounts. Corrections require a
-- separate audited adjustment policy; never edit or delete a settlement.
CREATE TRIGGER order_settlement_no_update BEFORE UPDATE ON order_settlements
BEGIN SELECT RAISE(ABORT,'settlement_immutable'); END;
CREATE TRIGGER order_settlement_no_delete BEFORE DELETE ON order_settlements
BEGIN SELECT RAISE(ABORT,'settlement_immutable'); END;
