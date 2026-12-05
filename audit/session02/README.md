# Session 02/25: offline database schema audit

This is an isolated diagnostic, not a migration, deployment, or cutover authorization. Run it only against an owner-provided, closed, standalone offline SQLite snapshot, never a production database file or a live WAL-mode copy. It compares the exact stored DDL of application tables, explicit indexes, views, and triggers against an in-memory migration replay; checks the exact migration ledger, foreign keys, and SQLite quick_check. It prints aggregate results only. Exact SQL comparisons deliberately fail closed on provider formatting differences. D1 provider parity must still be checked separately. No runtime/API contract or business rule changes.

From repository root:

```
python3 audit/session02/test_schema_contract.py -v
python3 audit/session02/schema_contract.py --snapshot /private/offline-copy.sqlite
```

Evidence supplement to `v4/MASTER-PLAN-CURRENT.md` (373 target, original per-item inventory still unavailable): 19/19 synthetic SQLite tests passed locally, including read-only file preservation, ledger drift, foreign key integrity, missing indexes and WAL rejection. No full-repository or remote D1 test is claimed for this new diagnostic. Main at audit start: 35ca02f1b01bbcc890419c82a62b3a35fd7b6299. Bot baseline: 96b982b226ac404cc96ff8359ef754f4366e381c.

Existing isolated D1 and security jobs passed at website baseline (run 47401204235), but browser gate failed: portal shell 154374 bytes > 150 KiB. Earlier deployment run 47396672883 stopped at backup evidence gate for migration 0028. Read-only preflight run 47395657208 verified prepared target schema 28/config parity/zero operational rows, with five active orders and two payment claims on the old schema 27 at that time. Reconcile all old obligations; do not recreate either existing resource. Preserve maintenance and the original binding. Integrate the diagnostic with the existing read-only D1 gates only after validating provider SQL parity and passing full isolated integration tests. Cross-file bot storage transactions, versioning, and live reconciliation remain open. No feature-count increment is claimed.

## Continuation — 2026-12-05 WIB

Bot commit [3cedf9a](https://github.com/NEXORAID-ID/nexoraid-bot/commit/3cedf9a2d83911c5d352c964d50574cb9b58ed74) adds durable per-file JSON replacement, strict initialized-record validation, and fail-closed reads/writes for missing or corrupt records. The existing file layout, record format, API and namespace remain unchanged. 13/13 isolated tests passed on Node 22 (including 20 concurrent same-file mutations); exact tested code blob hashes verified before non-force push. [Cross-repository UAT 47490804384](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47490804384) passed. [Bot CI 47490804320](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47490804320) and [dependency audit 47490804371](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47490804371) failed at the pre-existing dependency release gate (glob advisory GHSA-c6wh-w8c3-cv3g; six moderate findings), before the full bot test suite; never bypass that gate.

Railway read-only inspection showed the previous deployment online with one replica and a persistent volume. Its startup log stated that maintenance disables business startup, Discord connection and storage initialization. No environment values, volume, database binding or data were changed by this session. The new bot commit was not yet live at inspection.

Remaining: provider schema DDL parity preflight integration, cross-file transactions and multi-process concurrency control, storage migration/versioning, exact-head full CI, independently verified production backup/restore, and owner reconciliation of legacy obligations before separate Fresh Start cutover. Original 373-item checklist remains unavailable; no fabricated count or green status. This supplement avoids editing release-triggering v4 paths while parallel sessions are active. Session 02 remains partial.
