# Session 08 — Current A01–A85 audit evidence

This is the original **85 audit findings**, not the original 373 feature checklist. The individual 373 entries were not recovered from repository or conversation search; only group counts A–K 19/24/33/35/48/25/24/49/30/40/46 survive. No reconstructed item IDs or feature completion percentage. Preserve original MASTER-AUDIT.md as historical evidence. Where historical wording conflicts, December owner policy prevails. T = relevant isolated tests observed in current CI or existing named regression, not production verified; P = partial/historical evidence or business/operational gap; O = open. No row is marked production accepted.

Exact tested source: website 35589c8671fd6a53bd23381524b222cd06ed7546 ([Pages 47548010770](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47548010770), [D1 47548010830](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47548010830)); bot a85595589c21d196e6a6015ef53f9714575dd922 ([CI 47547917225](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47547917225)). Observed: website 324/324, real local D1 85/85, bot 451/451, security and native gate passed, portal 153343 bytes, five-role browser E2E and revoked-session E2E passed. 860 total checks, not features. Deployment skipped. Subsequent candidate changes need fresh CI; paired UAT now pinned to website tested source and includes new snapshot/closure protocol. Compare at initial inspection: website 103 ahead/0 behind main 0ec666f; bot 79 ahead/0 behind main e3f30a46. Documentation-only commits follow. No production acceptance or action authorized.

Current review counts: T 64, P 20, O 1; 85/85 audit rows mapped to an evidence statement and remaining boundary. This is a desk review of current CI logs, source samples and historical registry; not a comprehensive source re-audit.

| ID | Priority | Original finding | Evidence state | Evidence | Remaining boundary |
|---|---|---|---|---|---|
| A01 | P0 | Discord OAuth and checkout before guild membership; ticket delivery requires verified membership | T | Portal backend E2E: nonmember OAuth, checkout, join and machine ACK | Real Discord OAuth and actual join |
| A02 | P0 | Transactional ticket outbox | T | Checkout atomic rollback and outbox lease/ACK regressions | Live bridge write/restart |
| A03 | P0 | Automatic bot delivery vs manual command | T | Bot consumer authenticated probe, lease guard, automatic terminal-order closure | Live delivery without manual entry |
| A04 | P0 | OAuth PKCE | T | Public OAuth trusted redirect, PKCE and scopes | Live callback |
| A05 | P0 | Machine credential separate from actor | T | Machine credential, timeout, fixed origin and exact lease token | Live key separation/configuration |
| A06 | P1 | Actual schema health probe | T | Combined release health requires closure/catalog/finance schema guards | Actual deployed health |
| A07 | P1 | Redacted structured errors | T | Unexpected failure correlated privacy-safe diagnostics | Live structured logs |
| A08 | P2 | Bot branding docs | P | Historical branding/docs; current bot source and commands | Check actual guild branding |
| A09 | P1 | Node version docs | P | Bot CI Node 22; package engines >=22.13 | Runtime version parity |
| A10 | P1 | Fresh-start release gate docs | P | Fresh-start report and release gate docs | Owner cutover evidence |
| A11 | P0 | Existing OPEN TICKET category | T | Ticket privacy accepts only approved role IDs; ticket readiness tests | Live OPEN category mapping |
| A12 | P0 | No replacement category | T | Inventory validates targets and excludes private customer channels | Live category/legacy verification |
| A13 | P0 | Crash recovery across Discord/D1 | T | Lease renewal and restart; durable closure and migration recovery tests | Real Discord uncertain effects |
| A14 | P1 | Order claim button to D1 | P | Legacy claim and role tests; exclusive dispatch now forbids manual canonical claim | Validate current exclusive mode; supersedes old claim requirement |
| A15 | P1 | Portal ticket sync state | T | Portal backend E2E machine ACK and customer ticket state | Live UI ticket link |
| A16 | P0 | Persistent retry key across reload | T | Persistent checkout recovery/price tests; replay-only for ambiguous drafts | Real network interruption |
| A17 | P0 | Shared D1 web/bot/cart namespace deployed (website PR #32, bot PR #36); new manual entry fence candidate bot PR #39; authenticated live transaction pending | P | Shared cart and bridge tests; prepared Fresh Start namespace | Live shared D1 and bot parity |
| A18 | P1 | Common quota, membership, catalog and configured inventory guards deployed; Worker membership probe passed; isolated real D1 checkout and live transaction evidence pending | T | 85 local D1 checks, catalog guards and stock candidate tests | Configured actual stock; general inventory flag disabled |
| A19 | P0 | Atomic override snapshot deployed; SQLite/browser regressions passed; isolated real D1 checkout and live transaction evidence pending | T | Atomic price confirmation, replay original price, D1 rollback | Live checkout |
| A20 | P1 | Order message ID | T | Machine ACK rejects conflicting message identity; partial snapshot tests | Actual Discord embed mapping |
| A21 | P0 | Category capacity recovery | T | Bot readiness and recovery tests | Live category capacity/overflow |
| A22 | P1 | Canonical closure after all orders terminal | T | Closure fence browser E2E and bot drain tests | Live close/reopen/delete; owner-only verified-delete replaces terminal-only default where configured |
| A23 | P0 | Partial payment nominal handling | T | Schema28 direct payment correction and finance integration tests | Actual partial receipt reconciliation |
| A24 | P0 | Multiple partial receipts | T | Fee trial installments; schema28 actual underpayment correction | Official installment policy and actual receipt |
| A25 | P0 | Overpayment liability | T | Receipt cap and excess refund tests | Real overpayment reconciliation |
| A26 | P0 | In-progress refund | T | Fee trial full/partial refund and schema28 partial cancellation | Actual Owner refund decision |
| A27 | P0 | Explicit Join Seller fee | P | Seller review queue, fee policy and tests | Owner approved fee; no resale attribution |
| A28 | P0 | Payout approval vs paid | T | Payout overview and payout approval schema tests | Bank transfer and real earnings reconciliation |
| A29 | P0 | Investor agreement and funds gate | P | Investor attestation and split implementation; historical finance tests | Verified agreement and profit basis |
| A30 | P1 | Post-repayment policy | P | Post-repayment policy implementation and guarded schema | Owner attested actual post-repayment agreement |
| A31 | P0 | Unified cash ledger | T | Cash ledger single snapshot tests | Real opening cash and all references |
| A32 | P1 | Period close | T | Cash ledger period close and immutable history tests | Owner actual period close |
| A33 | P0 | Cross-ledger reference reconciliation | T | Cash duplicate reference tests incl pre-opening records | Resolve actual duplicates; finance latest conflict handling |
| A34 | P1 | Cost basis and margin | T | Financial report attribution coverage and mismatch checks | Actual costs; not certified net profit |
| A35 | P2 | Noncash bonus gear | P | Noncash bonus schema/recording guard | Actual bonus receipt and policy |
| A36 | P1 | Catalog price freshness | T | Price snapshot uses override at batch time; stale display reject | Actual catalog acceptance |
| A37 | P0 | Server-side variants | T | Variant parent guard / heist family fixture corrected | All source SKU business acceptance |
| A38 | P0 | Atomic rental inventory | T | Finite stock and rental reservation/release tests | Approved real capacity and candidate rollout |
| A39 | P1 | Warranty snapshots | T | Historical policy snapshot tests and isolated D1 runtime | Owner approved actual warranty |
| A40 | P1 | Promotion dates and eligibility | T | Promo price guards and isolated D1 tests | Owner approved actual promo terms |
| A41 | P1 | Bot catalog sync | T | Bot live catalogue reads canonical public API without credentials (fixture) | Actual Discord catalog parity |
| A42 | P2 | Global search | T | Five-role browser global search and scope | Live account and catalog search |
| A43 | P2 | Skeleton and empty states | T | Browser loading/empty/retry regressions | Complete visual states |
| A44 | P2 | Central toast | T | Browser toast and error controls | Real error handling |
| A45 | P2 | Calendar | T | Calendar and browser role scope | Live schedule and deadlines |
| A46 | P1 | Excel/PDF export | T | Native XLSX ZIP/inert strings; browser export | Visual print/export with actual records |
| A47 | P2 | PWA offline | T | Static-only cache v3 and offline browser test | Physical PWA installation |
| A48 | P1 | Persistent cart | T | Shared revision and checkout draft recovery tests | Actual cross-device use |
| A49 | P1 | Portal modularization | T | Portal raw shell 153343 bytes under 153600 budget | Further modularization if growth |
| A50 | P1 | Real responsive E2E | T | Chromium responsive and five-role browser E2E | Physical devices/accessibility review |
| A51 | P2 | Language consistency | P | Indonesian portal labels/browser; older language audit | Exhaustive copy review |
| A52 | P0 | Logging channel ID mapping | P | Historical fixed log IDs and private moderation tests | Live destinations and visibility |
| A53 | P1 | Legacy role names | T | Fixed role IDs work after rename; no spoofed names | Live names/roles |
| A54 | P0 | Role permissions mapping | T | Canonical Owner IDs; five-role matrix; session revocation | Live exact role membership/native permissions |
| A55 | P0 | Owner-only structure commands | T | Protected commands deny staff/seller/spoofed owner | Live command visibility |
| A56 | P1 | Single-replica persistence boundary | P | Historical single replica, bot storage tests | Current Railway volume/restart retention |
| A57 | P0 | Lost-volume recovery | T | Offline restore authenticates all records; scratch restore drill | Production-derived independent recovery |
| A58 | P0 | Encrypted off-volume backup | P | External backup receiver historical implementation; fresh storage manifest tests | Encrypted off-volume receipt and key custody |
| A59 | P0 | Deleted-channel reconciliation | P | Missing-ticket reconciliation historical audit; exact mapping guards | Actual missing channel audit |
| A60 | P1 | Integrated closure | T | Closure drain, replay, transcript and browser fence tests | Live deletion/transcript/settlement |
| A61 | P2 | Command docs | P | Historical command docs; current command tests | Compare actual registered commands |
| A62 | P1 | Audio legacy dependency audit | T | Bot mandatory release gate with locked dependencies/native FFmpeg/Opus | Live authorized media source |
| A63 | P1 | Real music control tests | T | Music cancellation, guards and native tests | Human listening, reconnect, long playback; durable queue not established |
| A64 | P0 | Transcript/log privacy | T | Private transcript rejects unauthorized access; paging and binary loss guards | Live privacy/retention and attachment archive |
| A65 | P0 | Account suspension | T | A65 suspension and stale-role denial tests | Actual account suspension/revocation UAT |
| A66 | P0 | Key rotation | P | Machine separation and auth tests; historic rotation documentation | Owner-controlled actual rotation |
| A67 | P0 | CVE scan | T | Current website security gate and bot npm audit --omit=dev --audit-level=low | Final exact SHA vulnerability scan |
| A68 | P0 | Secret history scan | P | Historical security workflow and log privacy tests | Exact history scan evidence review |
| A69 | P1 | Public and OAuth limits | T | Public edge limits deny excessive catalog/OAuth requests | Actual edge behavior |
| A70 | P0 | Attachment safety | T | Attachment MIME/structural validation and browser privacy tests | Real upload and retention; not malware certification |
| A71 | P1 | CSP | P | Portal CSP and document-security evidence | Live headers and complete surface review |
| A72 | P1 | Data retention | T | Retention report counts without exposing/deleting records | Owner retention policy and actual archive |
| A73 | P1 | Before/after audit | T | Role mutation records before/after and revokes sessions | Actual audit chain and retention |
| A74 | P0 | IDOR/RBAC tests | T | A74 cross-worker denial, five-role E2E | Live RBAC |
| A75 | P0 | Concurrency and replay tests | T | A75 stale payment/evidence, checkout replay, dispatch conflict tests | Live concurrency/recovery |
| A76 | P1 | Maintenance mode | T | Maintenance blocks browser/bot mutation and OAuth; bot startup fence | Actual freeze and controlled reopen |
| A77 | P1 | Pin Wrangler patch | P | Historical pinned Wrangler gate; current isolated D1 | Exact deployed version |
| A78 | P0 | Migration deployment compatibility | T | Schema 15 through 28 populated migration rehearsal; financial migration gate tests | Exact production migration digest and independent backup |
| A79 | P0 | Real backend browser E2E | T | Five-role backend E2E on latest tested SHA | Live UAT |
| A80 | P1 | Native dependencies CI | T | Bot mandatory native release gate | Railway audio runtime |
| A81 | P0 | Mandatory security gate | T | Current branch source/browser/security/D1/native passed; no deployment | Final paired gate and enforceable Railway predeploy |
| A82 | P1 | Isolated staging | T | 85 local real D1 checks; isolated browser fixture | Separate approved cloud staging and Discord guild |
| A83 | P1 | Release drift monitor | P | Historical drift monitoring observed; exact head comparisons | Current live SHA parity and monitor configuration |
| A84 | P0 | Restore drill | T | Isolated restore/migration tests and bot scratch drill | Encrypted source-derived external restore |
| A85 | P0 | Complete release evidence | O | Current audit index; paired cross-repo CI pending | Original 373 checklist, exact paired CI, live UAT, backup, approval and deployment |

## Release blockers (ordered)

1. Verify exact paired cross-repository acceptance, new snapshot and tombstone contract; resolve failures without lowering gates.
2. Obtain original 373-item list or explicit owner-approved replacement scope; do not declare completeness from 85 findings.
3. Preserve five historical active orders/two pending claims until independently reconciled. Verify exact source/target bindings, encrypted external backup, source-derived isolated restore and pending migration digest.
4. Controlled live five-role Discord/OAuth/QRIS, ticket/assignment/closure, music, actual stock and finance UAT. Scoped ACL rollout flags remain disabled; migrations require owner approval. Keep legacy tickets intact.
5. Confirm seller resale attribution, investor realized profit basis and outstanding policy before adding unsupported financial rules. Verify no unsupported product/fee assumptions.
6. Recheck candidate/main ancestry; promote exact approved sources only after release gates and owner authorization, verify runtime SHA/schema/config before reopening. No force push or production changes during audit.
