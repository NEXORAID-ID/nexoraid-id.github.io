# Master audit A01–A85 — evidence registry
Status: candidate development, not stable. Source: owner-approved 26 Nov 2026 audit, superseded where conflicting by December Owner policy. Historical evidence is retained, not current acceptance. Status labels: C = candidate implementation, O = open (defect, feature or verification); none are production-verified by this registry. Prior green CI for website PR #4 45822816039 and bot PR #6 45822887312 applies only to their initial commits, not later changes. Recheck current HEAD and tests before promotion.

| ID | Priority | Finding / required evidence | State |
|---|---|---|---|
| A01 | P0 | Discord OAuth and checkout before guild membership; ticket delivery after verified membership | ISOLATED E2E PASSED; LIVE UAT OPEN |
| A02 | P0 | Transactional ticket outbox | C |
| A03 | P0 | Automatic bot delivery vs manual command | C |
| A04 | P0 | OAuth PKCE | TEST PASSED |
| A05 | P0 | Machine credential separate from actor | C |
| A06 | P1 | Actual schema health probe | C |
| A07 | P1 | Redacted structured errors | C |
| A08 | P2 | Bot branding docs | C |
| A09 | P1 | Node version docs | C |
| A10 | P1 | Fresh-start release gate docs | C |
| A11 | P0 | Existing OPEN TICKET category | C |
| A12 | P0 | No replacement category | C |
| A13 | P0 | Crash recovery across Discord/D1 | IN PROGRESS |
| A14 | P1 | Order claim button to D1 | C |
| A15 | P1 | Portal ticket sync state | C |
| A16 | P0 | Persistent retry key across reload | C |
| A17 | P0 | Shared D1 web/bot/cart namespace deployed (website PR #32, bot PR #36); new manual entry fence candidate bot PR #39; authenticated live transaction pending | IN PROGRESS |
| A18 | P1 | Common quota, membership, catalog and configured inventory guards deployed; Worker membership probe passed; isolated real D1 checkout and live transaction evidence pending | IN PROGRESS |
| A19 | P0 | Atomic override snapshot deployed; SQLite/browser regressions passed; isolated real D1 checkout and live transaction evidence pending | IN PROGRESS |
| A20 | P1 | Order message ID | C |
| A21 | P0 | Category capacity recovery | C |
| A22 | P1 | Canonical closure after all orders terminal | IN PROGRESS |
| A23 | P0 | Partial payment nominal handling | O |
| A24 | P0 | Multiple partial receipts | O |
| A25 | P0 | Overpayment liability | O |
| A26 | P0 | In-progress refund | O |
| A27 | P0 | Explicit Join Seller fee | O |
| A28 | P0 | Payout approval vs paid | O |
| A29 | P0 | Investor agreement and funds gate | O |
| A30 | P1 | Post-repayment policy | O |
| A31 | P0 | Unified cash ledger | O |
| A32 | P1 | Period close | O |
| A33 | P0 | Cross-ledger reference reconciliation | O |
| A34 | P1 | Cost basis and margin | O |
| A35 | P2 | Noncash bonus gear | O |
| A36 | P1 | Catalog price freshness | C |
| A37 | P0 | Server-side variants | C |
| A38 | P0 | Atomic rental inventory | C |
| A39 | P1 | Warranty snapshots | C |
| A40 | P1 | Promotion dates and eligibility | C |
| A41 | P1 | Bot catalog sync | C |
| A42 | P2 | Global search | TEST PASSED |
| A43 | P2 | Skeleton and empty states | TEST PASSED |
| A44 | P2 | Central toast | TEST PASSED |
| A45 | P2 | Calendar | TEST PASSED |
| A46 | P1 | Excel/PDF export | TEST PASSED |
| A47 | P2 | PWA offline | TEST PASSED |
| A48 | P1 | Persistent cart | C |
| A49 | P1 | Portal modularization | TEST PASSED |
| A50 | P1 | Real responsive E2E | IN PROGRESS |
| A51 | P2 | Language consistency | TEST PASSED |
| A52 | P0 | Logging channel ID mapping | IN PROGRESS |
| A53 | P1 | Legacy role names | IN PROGRESS |
| A54 | P0 | Role permissions mapping | IN PROGRESS |
| A55 | P0 | Owner-only structure commands | IN PROGRESS |
| A56 | P1 | Single-replica persistence boundary | IN PROGRESS |
| A57 | P0 | Lost-volume recovery | IN PROGRESS |
| A58 | P0 | Encrypted off-volume backup | IN PROGRESS |
| A59 | P0 | Deleted-channel reconciliation | IN PROGRESS |
| A60 | P1 | Integrated closure | IN PROGRESS |
| A61 | P2 | Command docs | IN PROGRESS |
| A62 | P1 | Audio legacy dependency audit | IN PROGRESS |
| A63 | P1 | Real music control tests | IN PROGRESS |
| A64 | P0 | Transcript/log privacy | IN PROGRESS |
| A65 | P0 | Account suspension | O |
| A66 | P0 | Key rotation | O |
| A67 | P0 | CVE scan | O |
| A68 | P0 | Secret history scan | O |
| A69 | P1 | Public and OAuth limits | O |
| A70 | P0 | Attachment safety | O |
| A71 | P1 | CSP | O |
| A72 | P1 | Data retention | O |
| A73 | P1 | Before/after audit | O |
| A74 | P0 | IDOR/RBAC tests | O |
| A75 | P0 | Concurrency and replay tests | O |
| A76 | P1 | Maintenance mode | O |
| A77 | P1 | Pin Wrangler patch | DEPLOYMENT GATE PASSED |
| A78 | P0 | Migration deployment compatibility | DEPLOYMENT GATE PASSED |
| A79 | P0 | Real backend browser E2E | ISOLATED E2E PASSED |
| A80 | P1 | Native dependencies CI | NATIVE CI PASSED |
| A81 | P0 | Mandatory security gate | FULL PRE-DEPLOY GATE VERIFIED; WAIT FOR CI DISABLED |
| A82 | P1 | Isolated staging | LOCAL PASSED; CLOUD CANDIDATE |
| A83 | P1 | Release drift monitor | WEBSITE LIVE DRIFT DETECTED; RAILWAY CONFIG PENDING |
| A84 | P0 | Restore drill | ISOLATED RESTORE PASSED |
| A85 | P0 | Complete release evidence | IN PROGRESS |

## Candidate evidence
Website PR #4: initial commit 070f7f00, migration 0012 and ticket-queue tests; subsequent candidate changes add portal draft persistence, sync states and schema probe. Bot PR #6: initial commit 48bb583a, subsequent 31c8023b adds gated consumer. New commits require fresh CI. All open items must have specific code/test evidence or explicit external blocker; do not mark stable from this table alone. No data import, no real money transfers, no restructuring.

## Verified evidence register
| ID | Priority | Description | Root cause | Implementation file | Regression test | Implementation SHA | CI evidence | Deployment evidence | Final status |
|---|---|---|---|---|---|---|---|---|---|
| A01 | P0 | Membership in the configured Discord guild is checked before order insertion; missing credentials or an unavailable API fail closed. | The audit state did not reflect the existing membership gate. | `v4/worker.mjs`, `v4/membership.mjs` | `tests/membership.test.mjs` — credential/transport/rate-limit failures, exact guild member, non-member, mismatched identity, and bot account. | `0e75b0b` | `npm test` passed 50/50 locally; the main build at evidence collection passed in [run 45846230465](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45846230465). | No production membership-credential probe is available; `/api/health` reports login configuration only. | IMPLEMENTED |
| A04 | P0 | OAuth authorization uses S256 PKCE, with the verifier held in a secure HTTP-only cookie and checked at callback. | The authorization-code exchange previously lacked a proof-key verifier; the implementation was added in the merged PKCE change. | `v4/worker.mjs` | `tests/v4.test.mjs` — RFC S256 vector, secure verifier cookie, token exchange verifier, and missing-verifier rejection. | `4cef248bc0537c064a1829581aaf45ea851569f8` | Main SHA `21dc487bf9dc4b762e7cec80972ee065e5b26db2` at verification time: build passed in [run 45846230465](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45846230465). | [V4 deploy run 45846230511](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45846230511) succeeded; production `/api/health` reported release `21dc487bf9dc4b762e7cec80972ee065e5b26db2`, database ready, login configured. No real Discord OAuth sign-in was performed. | TEST PASSED |
| A13 | P0 | Website token-fenced renewal and HYPEBOTX consumer heartbeat are implemented; consumer fails closed on renewal/check failure. | Original 180-second lease could expire during long delivery. Discord side effects and D1 acknowledgement are not a distributed transaction; recovery still needs integrated testing. | `v4/ticket-queue.mjs`, `tests/ticket-queue.test.mjs`, `v4/TICKET-QUEUE.md`; bot `src/jobs/ticketLeaseGuard.js`, `src/jobs/webTicketJob.js`, `src/services/ticketService.js`, `src/tests/webTicketQueue.test.js` | Website regression covers renewal, concurrent claim denial and stale acknowledgement; bot fixtures cover renewal token, expiry, concurrent renewal coalescing, invalid responses and stop. | Website `9ce0f02` (PR #13); HYPEBOTX `4105bf9` (bot PR #12) | Website production CI 45848737980 passed (50/50); bot PR CI 45848870319 passed (63/63), dependency audit 45848870226 passed (0 vulnerabilities). | Website deployment verified; bot merged, deployment not yet verified at audit time. Queue remains disabled; real Discord/D1 crash-restart, uncertain side effects and duplicate prevention require staging evidence. | IN PROGRESS |
| A50 | P1 | Public pages and role dashboards are exercised at mobile, tablet, and desktop widths; the 320px closing CTA overflow is fixed. | Earlier Chromium coverage missed the narrowest public-page layout and all public pages across responsive breakpoints. | `tests/browser.mjs`, `styles.css`, `v4/login.html`, `v4/portal.html`, `v4/portal.css` | Chromium covers 13 public pages at five widths, service detail routes, and customer/worker/seller/management/owner portal fixtures at five widths. | `21e7018` + `eda2222` | Browser/build passed in [run 45858405454](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45858405454); isolated D1 passed in [run 45858405356](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45858405356). | Not deployed. Portal tests use controlled API fixtures; real-backend role workflow E2E remains open. | IN PROGRESS |

## 26 Nov execution update
- Website 7cdea591: membership verification and required request ID; processing refund; Cherax rate changes. Website 12630983: cash opening + consolidated view, CI 45823990589 passed. Website ec73b585: 22 exact heist SKUs, two rental SKUs, Joki Coding and VPN, seller browser fixture coverage. Latest CI required. Bot 5f2bd811: fixed log destinations, customer recovery marker and exact role allowlist; CI 45824055546 passed. Candidate only, no production claims. The membership token and independent machine credential must be configured securely before enabling checkout/ticket sync. A01/A26/A31/A36/A37/A52/A54 are candidate implementations or partial implementations, not final closure. Full finance, atomic reservation, warranties, dated promos, top-up actual prices, live integration and security evidence remain open.

## 27 Nov 2026 WIB — verified website evidence (supersedes older status text for these rows)

| Audit | Scope and result | Verified commit / CI | Remaining release boundary |
|---|---|---|---|
| A01 | Runtime Discord guild membership probe returned VERIFIED / HTTP 200 after manual-redirect hotfix; checkout membership remains fail-closed. | ea4c7fbf, [production 45865650498](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45865650498) | Real member/nonmember UAT still needed. |
| A22 | Canonical closure read-only preflight implemented and deployed; detects active customer orders, uncertain delivery and mapping conflicts. | a6958ead, [production 45866006693](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45866006693) | Durable closure/checkout fencing, bot integration and live staging remain mandatory. |
| A79 | Five-role browser runs real Worker with isolated SQLite D1 adapter; synthetic OAuth, request, claim, invoice, receipt, owner verification, work evidence, settlement, closure preflight and seller isolation. 60/60 Node tests and browser E2E passed. | 6533bb07, [PR CI 45868499754](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45868499754) | Discord and payment provider synthetic; actual member UAT, finance candidates and production integration not certified. |
| A84 | Seeded financial restore, independent reconciliation, rejection of mismatch, invalid SQL and ATTACH, copied session cleanup; isolated D1 migration/export/restore passed. | f66cb96d, [local gate 45866262430](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45866262430) | No evidence of encrypted off-volume production backup or production-derived isolated restore. Do not promote finance migrations on this alone. |

The labels RUNTIME PROBE PASSED, ISOLATED E2E PASSED and ISOLATED RESTORE PASSED describe only the named evidence. None is full production acceptance. Earlier evidence rows are historical records, not current release clearance. No change to production data or Discord channels.

- A36–A38 candidate PR #33: 79 explicit package SKUs, official Rockstar Support assistance price, canonical variant amounts, parent disable guard and rental capacity required. Preserves merged A17–A19 atomic checkout. Current CI and deployment evidence required. HyperBoostX free distribution, final top-up prices and owner attestation of complete catalog remain outstanding. A41 bot PR #32 merged; production registration and end-to-end parity not yet verified.


## Section D — portal UX evidence (PR #34, 27 Nov 2026 WIB)

Merged implementation: [9729838](https://github.com/NEXORAID-ID/nexoraid-id.github.io/commit/972983884ed31437eff6ece4d876be9255bb221c), PR head fdb6759d462df76f634e4db05e8709a41e73a1f8. [Pages/Chromium 45878215672](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45878215672) passed 73/73 unit tests and browser suite; [isolated D1 45878215648](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45878215648) passed. Evidence applies to that PR head and its tested merge context, not automatically to later main or production. No real Discord side effects occurred.

| ID | Implemented / evidence | Remaining verification |
|---|---|---|
| A42 | Role-visible menu/catalog search, Ctrl+K, server-scoped order query; browser and unit coverage. | Production account search and negative role scenarios. |
| A43 | Shared skeleton, empty and retry states across main portal data views. | Exhaustive error/empty/loading scenarios and visual review across all screens. |
| A44 | Shared deduplicated toast, session guard and notification request coalescing. | Explicit browser coverage of error/success/deduplication and expiration. |
| A45 | WIB deadline agenda, localized priority, overdue classification, calendar fixture and unit tests. | Real staging deadline creation/update and populated calendar for each role. |
| A46 | Native XLSX ZIP/CRC and inert strings; browser download and PDF generation; CSV path retained. | Visual PDF and spreadsheet review with representative real data. |
| A47 | Static-only cache, offline navigation/recovery on isolated Chromium server, install prompt and manifest. | Actual installation on target desktop/mobile devices; production cache isolation. |
| A49 | Shared UI/export module extracted, included in worker assets and browser fixture. | Remaining dashboard modules and architecture review. |
| A51 | Indonesian portal action labels and related browser selectors updated. | Complete public/storefront/dashboard copy and backend error localization review. |

Do not mark VERIFIED or Final Stable without current main CI, deployment evidence and remaining acceptance tests.

## Release gate evidence — 27 Nov
See [FINAL-STABLE-EVIDENCE.md](FINAL-STABLE-EVIDENCE.md). Scoped historical CI and deployment evidence is not blanket production certification. Production finance migration is blocked pending valid encrypted backup/restore evidence. Cloud staging and live drift monitoring still require dedicated configuration.

## Section E — HYPEBOTX evidence, 27 Nov 2026 WIB

Railway deployment `fec51821-590e-4393-9db9-8a590c6ba0e5` reports SUCCESS for bot commit `e058346d82a0e6bb4c865f2d231ae388d7debc3a`. Runtime logs 26 Nov 18:52:43–45 UTC show database initialized, 54 commands loaded, backup job started, HYPEBOTX ready, actor and machine probes true, queueRequested false. Startup is not acceptance of data recovery, external backup or Discord permissions. Prior service configuration showed one replica and persistent mount `/data/nexoraid`.

| ID | Evidence | Merge SHA | Bot PR CI | Outstanding acceptance |
|---|---|---|---|---|
| A52 | Fixed log IDs; moderation privacy guard PR 40 | 1b96b8d9 | [passed 45878381508](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45878381508) | Verify live destinations, dedicated moderation mapping and role visibility |
| A53 | Canonical role IDs independent of names, PR 43 | 6831111a | [passed 45878645058](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45878645058) | Verify renamed and optional roles live |
| A54 | Canonical role lookup and permission checks, PR 43 | 6831111a | [passed 45878645058](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45878645058) | Live all-role matrix and combined permissions |
| A55 | Owner-only central dispatcher, PR 34 | 13495547 | [passed 45877582235](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45877582235) | Live owner/non-owner command UAT |
| A56 | Single replica and persistent startup observed | e058346d | [passed 45879041281](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45879041281) | Production record count reconciliation and restart retention |
| A57 | Isolated encrypted restore, PR 37 | 7ce80190 | [passed 45877907186](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45877907186) | Actual owner-controlled production-derived drill |
| A58 | External receiver, PR 44 | 7051d1d4 | [passed 45878861588](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45878861588) | External destination, scheduling, receipt and key custody |
| A59 | Owner-only missing-ticket audit, PR 41 | d5f0ab65 | [passed 45878456004](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45878456004) | Actual canonical D1 reconciliation of missing channels |
| A60 | Durable closure candidate, paired PR 29 | candidate | candidate; recheck current head | Migration sequencing, backup attestation, integrated staging, queue remains disabled |
| A61 | Generated registered command reference, PR 34 | 13495547 | [passed 45877582235](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45877582235) | Verify registered commands against live guild |
| A62 | Native FFmpeg/Opus and security audit, PR 35 | 7bb96e4c | [passed 45878081495](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45878081495) | Actual runtime media sources and dependencies |
| A63 | Music control handler regressions, PR 45 | e058346d | [passed 45879041281](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45879041281) | Human listener and real Discord control acceptance |
| A64 | Transcript bounds PR 33 and moderation log privacy PR 40 | 138fbb34 / 1b96b8d9 | [passed 45878381508](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/45878381508) | Live transcript privacy, retention, PR 47 pending |

All thirteen remain open for final acceptance, not Closed. This registry does not authorize enabling the queue, applying production migrations, or creating a second bot replica. PR CI evidence is tied to tested PR heads; deployment is tied to the stated merge commit.

- A39/A40 PR #45: atomic warranty and promo snapshots; A41 bot PR #46 merged (d03c393). Production inventory in run 45879214639 proves only 0001–0015 applied. Unapplied rental/variant guards renumbered 0016/0017, policy 0018. Other open migration branches must coordinate unique consecutive versions; no changes to applied migrations, no invented owner terms and no backup gate bypass.

### Section D integrated acceptance — 27 November 2026 WIB

PR [#71](https://github.com/NEXORAID-ID/nexoraid-id.github.io/pull/71) merged at `8b8343be0c524f10d387a11ff42cb5098a0fda44`. Candidate head `dfe2b02791a87c198328bbf8bccf9e15f6316559`: [browser/build 45949998690](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45949998690), [security 45949998677](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45949998677), [isolated D1 45949998691](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45949998691) all passed. Integrates #58/#66 with checkout recovery and rental-stock restrictions preserved. Coverage includes isolated Worker five-role order/search/calendar workflow, forbidden plan edits, owner-only finance, CSV/XLSX/PDF exports, keyboard search and skip link, loading recovery and toast regressions. This supersedes the earlier fixture-only evidence for those specific workflows, not every control or device.

Remaining release evidence: latest integrated main CI, controlled five-role production UAT, full responsive visual and accessibility review, measured performance budgets, physical PWA installation and offline/cache isolation, complete action/form and translation inventory. Shared-controls follow-up adds native form validity, duplicate guard, retry/alert checks and bounded search; do not mark it passed until its own CI succeeds. No change to finance migration gate or production data; do not declare stable or bypass owner backup/restore requirement.

### Section D follow-up evidence — 27 November 2026 WIB

- PR [#73](https://github.com/NEXORAID-ID/nexoraid-id.github.io/pull/73) merged at `c46063316020c2ea9580f4862da30fc2fd9e64c5`; [security 45950264288](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45950264288), [D1 45950264210](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45950264210), [browser/build 45950264222](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45950264222) passed. Shared form controls, busy guards and bounded search covered.
- PR [#78](https://github.com/NEXORAID-ID/nexoraid-id.github.io/pull/78) merged at `f904f607c85c026abb3f0b4ea0c6755ce3e3f2a3`; [security 45950471720](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45950471720), [D1 45950471772](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45950471772), [browser/build 45950471785](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45950471785) passed. Indonesian labels and static form guards covered.
- PR [#79](https://github.com/NEXORAID-ID/nexoraid-id.github.io/pull/79) merged at `e72d1c301dc9075dd51208f6b5f34b0e7383055f`; corrected head `8368fdc022999ae6d5901b6c543cf97074c9b3de`: [security 45950895217](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45950895217), [D1 45950895240](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45950895240), [browser/build 45950895195](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45950895195) all passed. Build log: 126/126 tests, 153 pages, 5022 local links/assets, raw shell 98741 bytes versus 153600-byte budget; isolated fixture dashboard ready times owner 75ms, management 69ms, worker 69ms, seller 70ms, customer 67ms. Earlier browser failure at exact service label corrected and retested. These are not live performance or full WCAG scores. Real isolated Worker E2E covered order lifecycle, checkout, membership rejection, calendar/search scope, owner-only reports, exports and revoked session. Production device and account UAT remain open.
- PR [#86](https://github.com/NEXORAID-ID/nexoraid-id.github.io/pull/86) merged at `4fd847b7bba472dbe529e1b49c6cfd87bafbdfaf`: [browser/build 45953547356](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45953547356), [security 45953547449](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45953547449), [D1 45953547343](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45953547343) passed. All 42 role-menu combinations and 126 viewport checks passed. This verifies navigation and layout, not every action.
- PR [#87](https://github.com/NEXORAID-ID/nexoraid-id.github.io/pull/87) merged at `2b4edadffbcce844b6d249d868593d7d598e9f14`: [browser/build 45953767148](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45953767148), [security 45953767143](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45953767143), [D1 45953767129](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45953767129) passed. Actual isolated Worker/SQLite browser shared/internal messages, persistence and five-role privacy matrix passed.
- PR [#88](https://github.com/NEXORAID-ID/nexoraid-id.github.io/pull/88) merged at `0d58966b5828eb27822fd5c5b6d9dd796b7aff34`; [browser/build 45954013862](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45954013862), [security 45954013952](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45954013952), [D1 45954013822](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45954013822) all passed. Support and review browser acceptance, duplicate prevention, persisted resolution and role privacy verified in isolated Worker/SQLite. 126/126 unit tests.
- Attachment follow-up changes test transport to preserve request/response bytes and headers; covers invalid PNG rejection, payment/work upload/download and five-role access matrix. Candidate CI pending. No live attachments, production mutations or release gate bypass. Remaining action and live acceptance stay open.


## 3 December 2026 — current acceptance overlay
The current policy supersedes historical membership-before-checkout notes: Discord login and checkout work before joining, while private ticket delivery requires confirmed membership. Website PR #134 merged `be1c8e9e`; candidate security, isolated D1 and browser gates [47079439167](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47079439167), [47079439282](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47079439282), [47079439164](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47079439164) passed. Bot PR #101 merged `b078fa25` after [293/293 tests](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47080315875), dependency audit and cross-repo UAT. These are isolated tests, not live Discord acceptance. Latest deployments must be checked independently. One checkout fee of Rp500 is already allocated immutably; one transfer for multi-item checkout remains open, as do production-derived restore, live Discord and actual payment reconciliation. Source inventory in Cloudflare run 47076497972 showed one order, zero active orders, zero receipt rows; synthetic provenance not certified. No reset performed. Do not equate a successful deploy with A85 certification.
