# Session 02/25: offline database schema audit

This is an isolated diagnostic, not a migration, deployment, or cutover authorization. Run it only against an owner-provided, closed, standalone offline SQLite snapshot, never a production database file or a live WAL-mode copy. It compares the exact stored DDL of application tables, explicit indexes, views, and triggers against an in-memory migration replay; checks the exact migration ledger, foreign keys, and SQLite quick_check. It prints aggregate results only. Exact SQL comparisons deliberately fail closed on provider formatting differences. D1 provider parity must still be checked separately. No runtime/API contract or business rule changes.

From repository root:

```
python3 audit/session02/test_schema_contract.py -v
python3 audit/session02/schema_contract.py --snapshot /private/offline-copy.sqlite
```

Evidence supplement to `v4/MASTER-PLAN-CURRENT.md` (373 target, original per-item inventory still unavailable): 19/19 synthetic SQLite tests passed locally, including read-only file preservation, ledger drift, foreign key integrity, missing indexes and WAL rejection. No full-repository or remote D1 test is claimed for this new diagnostic. Main at audit start: 35ca02f1b01bbcc890419c82a62b3a35fd7b6299. Bot baseline: 96b982b226ac404cc96ff8359ef754f4366e381c.

Existing isolated D1 and security jobs passed at website baseline (run 47401204235), but browser gate failed: portal shell 154374 bytes > 150 KiB. Earlier deployment run 47396672883 stopped at backup evidence gate for migration 0028. Read-only preflight run 47395657208 verified prepared target schema 28/config parity/zero operational rows, with five active orders and two payment claims on the old schema 27 at that time. Reconcile all old obligations; do not recreate either existing resource. Preserve maintenance and the original binding. Integrate the diagnostic with the existing read-only D1 gates only after validating provider SQL parity and passing full isolated integration tests. Cross-file bot storage transactions, versioning, and live reconciliation remain open. No feature-count increment is claimed.
