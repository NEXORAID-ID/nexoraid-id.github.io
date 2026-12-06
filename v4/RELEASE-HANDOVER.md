# NEXORAID / HYPEBOTX — CURRENT RELEASE HANDOVER
Last consolidated: 2026-12-06 WIB. This is the current operational summary; older dated evidence and historical checklist paragraphs are not pending-work instructions. Canonical item-level status: [MASTER-CHECKLIST-373.md](MASTER-CHECKLIST-373.md).

## Release verdict
NOT FINAL STABLE. 333 T (related isolated test evidence, not full acceptance), 10 L (scoped actual acceptance), 30 B. 343/373 covered (91.96%), not 343 completed production features. Maintenance ON. Both repositories remain on release/final-stable-candidate pending safe promotion; no new PR, force push, scheduled automation or production test data. Read current heads and existing CI before further changes; don't rerun accepted work solely because a new session begins. Recheck only an expired, changed, or exact-SHA-dependent gate.

## Verified facts — do not ask Owner to repeat
- Actual encrypted website D1 backup, external private release download, checksum, isolated restore, totals/attachments and offline migration rehearsal succeeded; live source schema 27, target schema 28, pending source migration 0028 was not applied to source. Historical source is retained.
- Actual bot external encrypted backup, independent private release readback and isolated restore succeeded: 11 record types, 12 referenced lifecycle transcripts. Offline recovery keys Owner-attested. Never ask for keys, tokens, plaintext records or private evidence contents.
- Owner confirmed five stored active orders and two payment claims already resolved externally; exclude nine historical orders from the separate Fresh Start, retain original records, no invented settlement/status change. Read-only current reconciliation passed at web 4eab7b5 (163 API queries).
- Website target nexoraid-v4-fresh-20261205-47385363389 already prepared. Actual zero-opening run at 362b628: 404 read-only queries surrounding one authorized distinct-target write; opening Rp0, eight users and one management grant preserved; nine old orders excluded, production binding unchanged. NEVER insert opening again or create a new target. Private CUTOVER-EVIDENCE.json already generated on Owner terminal. If exact candidate needs a new receipt, use --verify-opening (not --prepare-opening) with the existing private archive-plan directory. Do this once when final release SHA is pinned, not after each documentation commit.
- Bot target fresh-20261205-v28 already exists. Actual read-only SSH preflight at 464772b passed, source retained, one guild configuration preserved, 16 ticket records and 27 backup-index entries excluded; zero old orders/payments/settlements/queues. Not activated. Do not recreate or re-export source unless the prior evidence is invalid for the next gate.
- Actual Discord inventory at 54cfb8f: 146 total channels, 9 open (3 unmapped), 10 closed (5 unmapped), 4 name-only candidates, 5 missing tracked channels, 16 tracked records, 0 tracked outside categories. Inventory is NOT complete archive; no channel changes. Existing private review remains available. Do not repeat inventory unless required for drift check.
- Archive implementation 1f78785 and b1522a2: per-reviewed-text-channel encrypted message and attachment capture, independent history readback, message content entitlement check, exact private recovery repository publication, independent download/decrypt/checksum. Latest CI passed. Batch runner added at bot 7ef5fe714544df827117924b7fac294b5982a16a; reuses per-channel encrypted capture and private publication, retains private retry checkpoint, excludes ambiguous/non-text channels, reports only counts. Actual Owner batch at 7ef5fe7 on 2026-12-06 WIB: 8/19 externally verified, 23 messages, 2 attachments, 11 capture failures, 4 unreviewed candidates, 5 missing tracked channels. All channels retained. Private checkpoint is already present; never recapture 8 completed. Bot 26017ff adds safe failure reasons, resumed verified receipt and comparison excluding only expiring signed Discord CDN URL parameters; exact failure causes still unknown. Latest fix CI pending; threads/deleted history/external resources not covered. No deletion or activation authorization.

## Exact last verified code
- Website candidate 38f61ca2aaacbdaec65b58bddec2eec077a828bb: GitHub Pages run 47642897148 and V4 run 47642897146 both success.
- Bot candidate b1522a279fbb373a23c5994716222d47e9723291: Bot CI 47643446422 and cross-repo 47643446434 both success.
- These are candidate checks, NOT final deployment. This document/pointer commit changes docs only; read actual head and new CI before any release. Historical web deployment schema 27 and old bot deployment must not be confused with candidate deployment.

## Owner policy already agreed
- Owner alone verifies payments and completion and closes/reopens/deletes tickets. Customer orders without Discord membership, joins for ticket afterward; no customer worker choice; automatic fair assignment, ON/OFF and queue.
- Normal worker 60% / Owner 40%; Fadly↔Rizki handoff worker 40% / Owner 60%; no duplicate commissions. Seller can sell only or sell+work; one mod menu for dual-role seller; default eligible non-joki resale commission 5%, editable by Owner; non-joki worker/admin fee max Rp10,000 per order. Checkout fee Rp500, no installments. Nearest rupiah rounding, proportional refund commission reduction, payout anytime with Owner approval. Underpayment must be paid, excess/refund subject to Owner decision.
- Investor split 70% Owner / 25% investor / 5% return of capital until repaid; actual distributable profit and agreement acceptance still required; don't fabricate a basis.
- Fresh Start opening book cash Rp0 already applied; this is not historical bank balance. Preserve archive. No new business rules/prices or repeated policy questions. Owner wants direct main final stable, no new PR/automation; maintain safe release gates.

## Only remaining 30 blockers
- Finance (6): D22, H05, H08, H43, K39, K40 — finish actual seller accrual/payout/refund reconciliation, cost/net profit and investor basis acceptance; no fake financial data. Code/tests exist for much of this; verify exact current implementation rather than rewriting.
- Security and traceability (4): I17, J24, K02, K03 — scoped credential rotation and release custody, individual source and acceptance mapping for 373.
- Actual web UAT (4): K29–K32 — OAuth, nonmember checkout, roles, real QRIS verification.
- Actual bot UAT (7): G23, K33–K38 — auto-ticket, assignment, ticket lifecycle, legacy safety, transcript archive, music/listener latency/tempo.
- Release (9): J32–J35, K42–K46 — safe main promotion, protected approval, CF/Railway deployment, Fresh Start cutover, deployed SHA, smoke, maintenance OFF, final Owner signoff.

## Next work, in order
1. After CI for bot 7ef5fe7 passes, privately inspect existing Discord review. If every eligible text channel is a genuine ticket, run the new batch script once with PRIVATE_REVIEW PRIVATE_RSA_KEY PRIVATE_DIR --confirm-reviewed-tickets-and-private-publish. The checkpoint reuses ciphertext on partial retry; no need to repeat prior inventory. If any eligible channel is not a ticket, use existing individually reviewed capture. Execute actual archive/readback, not another backup-tool rewrite. Review 4 name candidates and 5 missing tracked channels individually; no deletion on incomplete evidence, preserve original channels when necessary. Prefer actual acceptance over adding more scaffolding. Resolve K36/K37 and authorization prerequisites honestly.
2. In parallel where safe, finish finance acceptance and per-feature traceability with existing tests and exact source, consolidate UAT steps. Do not keep generating new versions of already working backup tools. Flag genuine Owner-only actions together; no fabricated live tests.
3. Pin final code heads; check existing CI; use exact current private evidence and read-only zero-opening reverification if required. Authorize bot namespace only after archive reconciliation. Coordinate protected deployment and main promotion; keep maintenance ON.
4. Run controlled UAT with isolated or explicitly approved test environment; actual Discord, real payment and listening checks require Owner participation. Verify exact deployed SHA and production smoke, then maintenance OFF and signoff only after applicable gates pass.
5. After each session, update THIS document and affected checklist rows only with new facts, exact commits/runs, next action, remaining blockers. Do not reproduce historical logs or repeat old tasks in user replies. State concrete changes and blockers, distinguish code/test/live outcomes. Do not increase the covered count for a T→L change. Do not claim final stable from CI alone.

Historical evidence is retained for audit, not a reason to redo accepted tasks. No secrets or private file contents belong in git.

## Latest session update — 2026-12-06 WIB

Bot batch archive commit 7ef5fe7 pushed; new CI not yet confirmed at time of this note. No production execution or channel deletion. Next concrete Owner action after CI passes: inspect existing private review and execute the batch capture/publish if the full eligible scope is correct. No count changes (333 T, 10 L, 30 B). Do not repeat backup or opening cash.

## Latest finance session — 2026-12-06 WIB

Seller ledger current display state and portal summary corrected: distinguish zero entitlement, invalid unpaid facts, refund reapproval, current reservation and consumed manual payout after refund. Current reservation selection prefers active matching intent over obsolete history; portal displays net held and active reservation rather than historical gross buckets. Added isolated regression tests. No schema migration, candidate activation or real financial settlement. D22/H08/K39 remain blocked on actual acceptance. Batch archive CI and Owner execution remain next actual archive action.

## Actual partial Discord archive — 2026-12-06 WIB

Owner terminal at 7ef5fe7: selected=19, captured=8, verified=8, failed=11, messages=23, attachments=2, unreviewed=4, missing=5, threadsCovered=false, archiveComplete=false, deletionAuthorized=false, activationAuthorized=false, productionChanged=false. All 11 failures at capture. Prior Bot CI 47644088626 and cross-repo 47644088659 success. Bot fix 26017ff pushed; retry only failed channels using same original review and checkpoint after CI, preserve previous external verification. Do not request private report contents or recapture eight successful archives. No change to 333 T, 10 L, 30 B.
