# NEXORAID / HYPEBOTX — Current Deep Audit

**Audit cut:** 18 December 2026 22:45 WIB  
**Repositories:** `jxxzy/nexoraid-id.github.io` and `jxxzy/nexoraid-bot`  
**Release verdict:** **NOT FINAL STABLE**  
**Production database:** schema **036**  
**Migration 037:** **HOLD**  
**Maintenance:** **ON** until protected release/acceptance gates are complete.

This document consolidates the NEXORAID/HYPEBOTX project history discussed across the December 2026 work sessions, the recovered 553-finding register summaries, current GitHub `main`, current CI evidence, Cloudflare production state, and Railway production state. Historical evidence is retained, but only current exact-head/provider observations are treated as current facts.

## 1. Owner constraints that remain binding

- Work directly toward `main`; no force-push, no security bypass, and no fake production acceptance.
- Do not rebuild the website or bot from zero. Reuse accepted fixes and continue only unresolved work.
- Preserve historical finance/ticket/archive evidence. Do not reset business data or recreate the Fresh Start target without a concrete invalidation.
- Production migration 037 is allowed only after schema-036 bugfix/release gates and explicit protected migration requirements are satisfied.
- Maintenance stays ON until the release is actually ready; Owner performs the final public-opening decision.
- `553/553` and `373/373` are evidence/acceptance targets, not numbers that may be inferred from a green aggregate CI run.

## 2. Current exact Git heads

### Website

Current `main`: `7933142984e150b872e56eb37e07d0e1a0167f7d`.

Newest source changes:
- `c43a4c91aa871632cf1e15fade9c7e3a4b5d6b56` — role-scoped keyset pagination for order listing with bounded page size, filtered total, and no cross-customer rows.
- `c247363b8e0ddaeb34d661ec7c4bfe90c6fc64a3` — preserves the exact scoped total even when a valid cursor is already past the last row.
- `7933142984e150b872e56eb37e07d0e1a0167f7d` — regression coverage for exhausted cursors and scoped empty searches.
- `9821b1d87c266986be711df3d0e7f923a7997c76` — production publication is explicit opt-in; push CI/build can stay green without silently publishing production.

Current exact-head GitHub Actions:
- Pages workflow run `50326312573`: SUCCESS. Build/security jobs passed; publication job was SKIPPED by design.
- V4 workflow run `50326312646`: SUCCESS. Local-D1, security and release-intent passed; production deploy was SKIPPED.
- Exact source suite: **1,873/1,873 passed**, 0 failed.
- Build: **514 pages**, including 501 static service pages; **16,453 local links/assets verified**.
- Browser checks include five-role menus, lost-response checkout recovery, isolated nonmember OAuth/checkout/outbox flow, catalog-image management, communication privacy, calendar, attachments, support/review, reporting, closure fence, revoked-session behavior and mobile/static smoke.
- Those browser tests use isolated/synthetic data where stated; they are not a substitute for live production acceptance.

### HYPEBOTX

Current `main`: `0414855d639ba61771c1d6d56e41e8007e6d0a63`.

Newest bot source fix:
- `0414855d639ba61771c1d6d56e41e8007e6d0a63` — AI attachment extraction now discloses workbook/raw-format and truncation limits together, artifact replies disclose partial-source extraction, and persistent-memory opt-in failure no longer claims success.
- The same head also contains focused regressions for stock/message mention safety, 8-ball/AFK input bounds, weborder list complete-row output/count, and log date rotation.

Exact-head CI:
- Bot CI run `50240537508`: SUCCESS, **1,371/1,371 passed**, 0 failed.
- Dependency audit `50240537527`: SUCCESS, **0 known vulnerabilities** in the checked production dependency audit.
- Cross-repository finance/ticket UAT `50240537492`: SUCCESS.
- Acceptance-source index at this pair: **373 rows**, 547 original refs, **0 missing refs**, 376 stale historical refs, 373 rows with implementation candidates, 371 rows with test candidates, and `semanticAcceptanceVerified=false`. This is source traceability evidence, not 373/373 acceptance.

## 3. Production provider state

### Cloudflare website

Current deployed Worker is still not at website `main`.

Observed production configuration:
- Worker: `nexoraid-v4`.
- `RELEASE_SHA=293379095011cba1d8daf584468c9445c132bccd`.
- `MAINTENANCE_MODE=true`.
- Worker production binding points to the prepared Fresh Start D1 database.
- D1 migration ledger currently ends at **36 / `0036_management_seller.sql`**.
- **0037 is not applied.**
- Latest Worker deployment observed in Cloudflare remains the 10 December deployment line; therefore current GitHub website `main` has not been promoted to production.

This is the largest current website release drift: source and CI have advanced materially while production remains intentionally fenced on schema 036 and the older release SHA.

### Railway bot

Railway production is aligned with bot `main`:
- Project service: `nexoraid-bot`.
- Source: `jxxzy/nexoraid-bot`, branch `main`.
- One production replica with the persistent bot volume mounted.
- Latest deployment `ccbb2ed7-11d8-4161-a42d-a32eab5d58f7`: SUCCESS.
- Deployed commit: `0414855d639ba61771c1d6d56e41e8007e6d0a63`.

Therefore the bot currently has exact Git/Railway deployment parity; the website does not yet have exact Git/Cloudflare production parity.

## 4. Branch state

- Website branch inventory: `main` only.
- Bot branch inventory: `main` plus `release/final-stable-candidate`.
- Compare `main...release/final-stable-candidate`: candidate is **0 commits ahead and 4 commits behind** `main`; it contains no unique commit that needs merging.
- The legacy candidate branch is therefore not a source of missing fixes. Removal is branch hygiene only; it must not be merged/cherry-picked back into `main`.

## 5. Recovered 553-finding register status

The original project register is 303 website findings + 250 bot findings. The latest reconciled status snapshot recovered from the project audit is:

| Status | Web | Bot | Total |
|---|---:|---:|---:|
| Current-CI targeted evidence | 41 | 53 | 94 |
| Historical targeted evidence | 76 | 3 | 79 |
| **Targeted evidence subtotal** | **117** | **56** | **173** |
| Partial / candidate | 111 | 186 | 297 |
| Open / gate / insufficient evidence | 25 | 7 | 32 |
| Held for schema 037 | 4 | 0 | 4 |
| Validation / policy | 21 | 0 | 21 |
| Duplicate / derived impact | 25 | 0 | 25 |
| Verified design disposition | 0 | 1 | 1 |
| **Total** | **303** | **250** | **553** |

Important interpretation:
- **173/553 is the last individually reconciled targeted-evidence count**, not the number of production-accepted bugs.
- **297 partial/candidate does not mean 297 currently reproducible bugs.** Many already have source changes or indirect coverage but still lack exact per-ID closure evidence.
- **32 open/gate + 4 schema-037-held** are the highest-priority unresolved technical/release rows.
- The newest website pagination fixes and larger exact-head suite are real progress, but this audit does **not** automatically increment 173 unless each affected register ID is mapped and dispositioned explicitly.
- Example: bot finding **B053** still says `/weborder list` lacks complete pagination. The website API now provides bounded cursor pagination and exact totals, while the bot command has evidence for total/complete rows; until the bot command actually consumes/proves the full pagination flow, B053 remains partial rather than falsely closed.

## 6. 373-feature acceptance state

Canonical project state remains:
- **333 T**
- **23 L**
- **17 B**
- Of the B rows, project handover identifies **12 active blockers**; the remainder include accepted manual-waiver/deferred categories and are not equivalent to active fixable blockers.

The recurring active blocker set from the finalization workstream is:
- D22 — Seller commission/refund/payout actual reconciliation.
- H05 — actual net-profit validation.
- H08 — actual reseller revenue validation.
- I17 — production credential-security evidence.
- J33 — protected deployment evidence.
- K02 — individual source traceability.
- K03 — individual 373 acceptance.
- K30 — actual nonmember checkout acceptance.
- K35 — actual ticket lifecycle acceptance.
- K36 — historical ticket archive safety/completeness.
- K37 — transcript completeness.
- K46 — final acceptance/signoff.

Do not infer closure of these from aggregate unit/browser CI.

## 7. Recent bugfixes that are already real and should not be redone

Website work already present in current history includes:
- OAuth/session and role-refresh hardening.
- checkout lost-response/idempotency protections.
- ticket/order-done integrity and replay protections.
- seller payout/refund/ledger recovery guards.
- catalog image recovery and stale-revision fencing.
- role-scoped notifications and dashboard/report consistency improvements.
- saved-service and timeline pagination.
- order list role-scoped cursor pagination and exact count handling at the newest head.
- main-only workflow/release consolidation and explicit publication opt-in.

Bot work already present includes:
- canonical order/ticket mapping and closure fencing.
- assignment notice/recovery durability and bounded snapshots.
- payment-proof fail-closed behavior during maintenance/ambiguous snapshots.
- Discord channel/missing-code normalization.
- command-registration recovery/readback hardening.
- persistent storage coordination/journal safety, encrypted backup and restore tooling.
- AI attachment/artifact partial-content disclosure and persistent-memory failure handling.
- input bounds/mention suppression and durable logging regressions.
- dependency/security fixes already represented by current clean audit.

Future work must verify these before rewriting them.

## 8. What is actually still preventing final stable

1. **Website production parity:** current GitHub `main` is not deployed to Cloudflare production.
2. **Schema 037:** intentionally not applied; four register findings are explicitly held for it.
3. **Independent/protected D1 release verification:** production remains on 036 with maintenance ON.
4. **Actual financial acceptance:** seller payout/refund/commission, net profit and reseller revenue require real reconciliation evidence, not fabricated transactions.
5. **Actual protected/web UAT:** nonmember checkout and required live role/provider paths still need valid evidence.
6. **Actual ticket/archive/transcript acceptance:** lifecycle and retained historical evidence are still separate gates.
7. **Individual 553 disposition:** partial/candidate rows need exact mapping to current source/tests instead of aggregate assumptions.
8. **Individual 373 acceptance:** source-index coverage is strong, but semantic/production acceptance remains false.
9. **Final protected deployment/signoff:** only after the above; no maintenance-off shortcut.

## 9. Next execution order

1. Freeze the exact current pair: web `7933142`, bot `0414855`.
2. Reconcile the 553 register against this exact pair, beginning with 297 partial/candidate and 32 open/gate rows; map each to exact source/test evidence.
3. Close only rows with exact proof; fix current reproducible failures on `main` and add a regression before changing status.
4. Complete active 036-compatible blockers without introducing 037 early.
5. Complete required actual/provider acceptance that cannot be replaced by mocks.
6. Run protected 036→037 migration only after its prerequisite gates are green; verify ledger/inventory independently.
7. Deploy the exact website release to Cloudflare and verify release SHA/schema/maintenance/OAuth/provider parity.
8. Rerun exact-pair CI/UAT after any release-affecting commit.
9. Produce final individual 553 and 373 evidence matrices.
10. Only then perform Owner-controlled maintenance OFF/final acceptance.

## 10. Audit conclusion

The project is materially more advanced than the older 173-evidence snapshot suggests, because current exact-head CI is larger and several source fixes landed afterward. However, the correct release status remains **NOT FINAL STABLE** because production website drift, schema-037 hold, individual register closure, and protected/live acceptance are still open.

Do not report `553/553`, `373/373`, migration 037 complete, or maintenance OFF until those facts are independently true.
