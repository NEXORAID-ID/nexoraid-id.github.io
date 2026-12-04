# Master Plan — stage 01 evidence baseline (2026-12-05 WIB)
Target: 373 requested features, not 373 verified. The exact original item-by-item list was not recovered; the following is a category-level evidence map, not a fabricated numbered checklist. This audit is partial: repository inventories and selected source/tests, not exhaustive line-by-line review.
Website baseline 727350056376acff06fcadeba2c38bc855837349; bot baseline 5c89a0d7ea4bee4f60bffa3fccaa068067b07b58. Fresh D1 schema 28 prepared with zero orders and eight users; fresh bot namespace prepared with zero order/ticket records, source retained. Neither is activated. Do not create another database just for routine changes.

| Group | Target | Existing implementation / tests to inspect | Open verification or gaps |
|---|---:|---|---|
| A | 19 | worker-dispatch, worker-handoff, workspace/presence, attendancePanelSetup, workerPresence, workerAssignmentNotice; individual capacity owner API/UI added in this stage | shift scheduling, Discord deadline delivery and live fairness/role matrix; portal overdue count implemented; capacity handoff constraint is still conservative (idle recipient only) |
| B | 24 | worker OAuth, membership, customer, catalog, business, session and variant tests | complete catalog acceptance, live OAuth, role mapping and stock/promo validation |
| C | 33 | direct-checkout, checkout-fee, shared-cart, operations, collaboration, checkout and schema28 correction regressions | real checkout and payment proof UAT, paid order assignment |
| D | 35 | portal, portal-core/ui, browser tests, annual-report (now includes daily/weekly), performance, calendar, export | role-specific live browser flows and mobile usability, full feature matrix |
| E | 48 | ticket-queue, ticket-lifecycle, closure fences, owner-ticket-commands, bot webTicket jobs and recovery/closure tests | live Discord/D1 lifecycle and legacy channel reconciliation |
| F | 25 | bot command registration, publicChannelRepair, role/access, privateModerationLog, community repositories/jobs | live welcome, testimony, giveaway and permission acceptance |
| G | 24 | musicEngine, multiMusicSource, voiceRecovery, playbackGuard and audioRuntime tests | real voice playback, source reliability, latency and quality listening |
| H | 49 | workspace, cash-ledger, business, order-transition, settlement triggers, report, worker earnings and finance UAT | real receipt reconciliation, payout and investor obligations, archives |
| I | 30 | role-audit-security, document-security, attachment-structure, public-rate-limit, maintenance-fence, bot interaction safety | production credential/role boundaries, security gate at exact final SHA |
| J | 40 | fresh provisioning, persistent storage, CI workflows, staging and deployment verification | cutover, branch inventory, production monitoring, configuration parity |
| K | 46 | unit/browser/local D1/native bot gates and cross-repository finance/ticket UAT | original per-item traceability, full live UAT, fresh cutover, release acceptance |
| Total | 373 | Category inventory only | Not final stable |

Evidence: website Pages/browser run 47393802446 SUCCESS; bot CI 47392601172, dependency audit 47392601168, cross-repo UAT 47392601015 SUCCESS. Fresh D1 run 47385363389 SUCCESS. Railway deployment 9612b994-59b1-4d80-a7de-66f5c38ead9c logged successful fresh preparation and maintenance; no activation. Live D1 remains separate; existing active obligations must be resolved or classified before cutover. No unsupported claims of complete implementation or production acceptance.

Stage 01 additions: the exclusive worker notification scope no longer exposes unassigned orders; overdue counts apply only to responsible workers or owner/management. These are code changes with new regression tests; verify the current SHA before accepting. Capacity reduction never evicts existing assignments. Capacity is configured in the owner team panel and applied to automatic dispatch; handoff remains conservatively idle-only.

Stage 02: owner cutover path now defaults to the already provisioned D1 and never creates a new target. A separate read-only preflight reports configuration parity, exact schema, clean target and aggregate old obligations. This is not cutover authorization; real balances and open tickets cannot be discarded. Existing archive evidence is still required for the protected binding switch. The real-archive path inserts only owner-reconciled opening cash into the isolated target, after verification.

Stage 03 candidate: canonical attendance GET now also returns own capacity and distinct active customer-ticket count, matching automatic dispatch. Browser dashboard reads the same values; Discord companion support is developed against this additive contract. OFF never cancels assigned orders. Stage 02 target preflight run 47395657208 succeeded: config parity, schema 28, zero target operational records; source remains schema 27 with five active orders and two claims, other checked obligation counts zero. No activation. Stage 01 website full Pages/browser/security run 47395189698 passed.


Stage 05 partial RBAC hardening: Owner-only order completion enforced in API, atomic SQL and portal controls. A confirmed Discord worker-role revocation restricts existing website sessions immediately; bounded OAuth fallback remains for unavailable Discord lookups. Existing Owner IDs, Discord Owner role, D1 grants and ticket lifecycle fences remain. Added five-role regression cases. Remaining: full Node/browser and cross-repo integration suite, live Discord role/permission inventory, management/seller grant synchronization, session refresh/revocation evidence, and full per-feature permission matrix. No resource activation or maintenance changes.
