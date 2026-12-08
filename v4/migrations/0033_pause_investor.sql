-- Owner instruction: pause all investor writes; keep all historical data readable.
CREATE TRIGGER pause_investor_capital_v33 BEFORE INSERT ON investor_capital
BEGIN SELECT RAISE(ABORT,'investor_paused'); END;
CREATE TRIGGER pause_investor_attestations_v33 BEFORE INSERT ON investor_attestations
BEGIN SELECT RAISE(ABORT,'investor_paused'); END;
CREATE TRIGGER pause_investor_post_policies_v33 BEFORE INSERT ON investor_post_policies
BEGIN SELECT RAISE(ABORT,'investor_paused'); END;
CREATE TRIGGER pause_investor_noncash_bonuses_v33 BEFORE INSERT ON investor_noncash_bonuses
BEGIN SELECT RAISE(ABORT,'investor_paused'); END;
CREATE VIEW investor_paused_v33 AS SELECT 33 AS version;
