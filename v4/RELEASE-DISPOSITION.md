# Release disposition — 8 December 2026 WIB

## Current release scope
Owner scope decision (8 Dec 2026): investor distributions are intentionally postponed; H43 and K40 are deferred outside the active release scope. Owner also confirms QRIS is already settled for operational release and previously waived repetition of actual-transfer UAT (K32). The official static QRIS asset, isolated invoice/payment authorization and replay tests remain evidence; no independent real funds-transfer certification is claimed. Active scope: 371 rows (333 T, 19 L, three Owner-accepted manual UAT waivers K32/G23/K38, 16 unresolved active blockers). Music was previously declared complete by Owner; 27 live playback telemetry samples support this operational disposition. No independent audible acceptance is claimed. Full 373-row strict register remains 333 T, 19 L, 21 B; waived/deferred are not independent live PASS. Preserve payment safeguards and investor write hold. Do not request another QRIS transfer merely to close a checklist item. Other acceptance criteria remain unchanged.

Canonical register remains strict: 333 related isolated evidence, 19 scoped live acceptances, 21 unaccepted rows. Waiver/deferment is not PASS, and this separate disposition does not authorize public opening. Owner previously waived repeating manual team UAT and requested QRIS/audio manual UAT be recorded waived rather than fabricated as PASS. Latest request also requires end-to-end production verification; retain the distinction until evidence is available. No test payment, production ticket deletion, or policy changes here.

| ID | Disposition | Evidence / remaining scope |
|---|---|---|
| D22 | Financial event validation pending | Schema 34 refund cancellation and commission regression passed; actual payout receipt not certified. |
| H05 | Financial data pending | Actual recorded costs and profit reconciliation required. |
| H08 | Financial event validation pending | Seller finance enabled, no actual resale earnings certification. |
| H43 | Deferred — investor paused (outside active release scope) | Schema 33 write hold; no distribution basis certified. |
| K40 | Deferred — investor paused (outside active release scope) | No actual agreement/distribution acceptance. |
| G23 | Owner accepted music — manual listening waived; not an active blocker | Actual 27 playing samples: missed frames 0, rebuffer 0, tick lag max 9 ms, playback delta max 19 ms, WS ping 5–21 ms. |
| K38 | Owner accepted music — manual listening waived; not an active blocker | Same actual samples, no human listening claim. |
| K32 | Owner accepted operational QRIS — manual transfer UAT waived; not an active blocker | Official static QRIS asset verified; isolated payment and checkout tests passed. Owner confirms completion; no independent transfer or bank settlement certification claimed. |
| I17 | Security proof pending | Credential rotation/rejection of retired credentials not fully evidenced; never disclose secrets. |
| J33 | Deployment governance evidence pending | Successful protected workflow; approvals endpoint empty, no invented approval. |
| K02 | Traceability partially verified | 373 unique rows, no missing paths; 28 refreshed blob references; 224 implementation/config pointers, 201 test pointers. |
| K03 | Per-item acceptance incomplete | 458 website + 625 bot regression passes are not 373 feature acceptances. |
| K29 | Production evidence pending | Actual Discord OAuth callback after opening. |
| K30 | Production evidence pending | Actual nonmember checkout and guild join. |
| K31 | Production evidence pending | Five-role actual access matrix; manual repetition previously waived. |
| K33 | Production evidence pending | Actual automatic ticket delivery with maintenance off. |
| K34 | Production evidence pending | Actual ON/OFF and dispatch. |
| K35 | Production evidence pending | Actual authorized close/reopen/delete; no active ticket test deletion. |
| K36 | Historical scope retained | Existing archives preserved; no blanket deletion or recapture. Uncovered evidence remains. |
| K37 | Historical scope retained | Existing archive external readback verified for selected channels, completeness unresolved. |
| K44 | Scoped live PASS | Public read-only smoke verified in Cloudflare 48066932696 and Railway e14d2777; actual transaction UAT separately pending. |
| K45 | Scoped live PASS | maintenance=false and public_launch_verified=true, Cloudflare 20:23:54 WIB; Railway confirmed at 20:29:14 WIB. |
| K46 | Final signoff pending | Strict 373/373 cannot be claimed. |

Scoped closures this audit: K39 (approved Seller policy), K42 (verified authorized Fresh Start cutover), K43 (exact deployed pair snapshot). Current-head parity must be reverified after docs-only updates. Earlier deployment proofs remain valid for their exact commits.

Runtime source: Railway deployment e6a5fc0a-fdb9-4e6e-827a-2b92ab8b437a (bot 3b8ac19). 112 post-start runtime entries sampled through 20:02 WIB; previous 111-entry sample contained zero application warnings/errors and neither scoped-protocol nor recovery warning. Website release 7df62da verified schema 34, five enabled business policies, authenticated bridge and membership. No public launch or actual fund movement performed.

Branch audit: both candidate refs are fully reachable from main; deletion requires GitHub ref-delete capability unavailable in connected tools. Do not recreate or repeat migration. Recheck current main and successful CI before public transition.

## Post-opening verification — 20:29 WIB
Website c30699eae7bc0414a3e4eac0e7b5299908ddffe9 and bot e73e7377beb9108da09330047dd198cd766c9e92 deployed successfully. Website source 458/458, browser and local D1 gates passed; bot 631/631, security and cross-repo UAT passed. Railway reported 36 AI channel descriptions updated and 0 unavailable, ticket and closure readiness true, 9 active orders/6 active tickets, 12 delivered, 0 queue inconsistencies, pending and leased. One absent customer has ACL deferred; do not invent closure. Production counts: 12 orders, 11 checkout fee charges, 9 receipts, no settlements, cost basis, operating expenses, Seller accruals/payouts or investor distributions; rental policy and capacity both zero. Seller rate uses the default 5% when no override exists; absence of rate versions is not itself a failure. No false sales, receipts, costs, supplier commitments, or payouts created. 547 source references verified at pinned pre-docs heads, 7 refreshed, 3 stale row states corrected, zero missing; semantic per-item mapping remains incomplete. Protected deployment approvals endpoint returned [] (no proof of reviewer approval). Current-head parity to be checked after this documentation commit. K44/K45 scoped closures do not close K29–K38 transaction/listener requirements or K46.

## Active closure matrix — 8 Dec 2026 WIB
16 unresolved active rows, not 16 confirmed bugs. D22/H05/H08: reconcile actual commission/cost/settlement facts and isolated payout/refund tests. I17/J33: verify credential rotation/retired-key rejection and actual deployment approval/policy. K02/K03: semantic requirement-to-source-to-test mapping. K29/K30/K31/K33/K34/K35: OAuth callback, nonmember checkout/join, five-role permissions, delivery, ON/OFF dispatch and lifecycle tests; isolated UAT does not establish actual production acceptance. K36/K37: retain verified archives and reconcile uncovered historical scope. K46: final active-scope acceptance only after remaining criteria. No other waiver and no production writes.

## Targeted 14-item evidence update — 8 Dec 2026 WIB
Bot 0a691a7a48bc6fa14f09822b6ef53531c1e11a57, cross-repo run 48075670895 job 147509873290 pinned website 8eb234e9001c83ac11a27f61c0dad69c688680d1: 504/504 SKU/concurrency, 97/97 finance/ticket and 1324/1324 additional OAuth, role, queue, maintenance, lifecycle and acceptance checks passed. Detailed item-to-test matrix: https://github.com/NEXORAID-ID/nexoraid-bot/blob/0a691a7a48bc6fa14f09822b6ef53531c1e11a57/docs/targeted-acceptance-2026-12-08.md . Web 8eb234e9001c83ac11a27f61c0dad69c688680d1 source CI 48073748036 job 147503302678 1737/1737; real local D1 isolated job 147505134555 209/215 assertions separately passed. Bot prior 08491a8 CI 1145/1145. Refreshed 14 of 547 exact source references, 2 stale row states, zero missing at the pinned snapshots; semantic acceptance remains open. Added automatic active-scope calculation with fixed Owner dispositions and actual Worker synthetic rotation/rejection test; new CI pending. I17 actual provider rotation and J33 actual protection metadata cannot be verified through the connected endpoints; no production key changed. Historical archive gaps retained. No blocker row is promoted solely because isolated tests pass. 16 unresolved active items (14 requested here plus D22/H05); final signoff pending.
