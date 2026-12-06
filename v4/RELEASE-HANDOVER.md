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
- Owner terminal 2026-12-06 WIB at bot 9ad1042fd12030d28cd097b5c160289fb22098d4: selected=19, captured=19, verified=19, failed=0, resumed=18, messages=1636, attachments=95, attachmentSizeMismatches=37, mentionGamesMismatches=1, unreviewed=4, missing=5, threadsCovered=false, archiveComplete=false, deletionAuthorized=false, activationAuthorized=false, productionChanged=false. Both observed mention_games values retained in encrypted evidence; 37 original attachment sizes remain unverified. Scoped actual external archive/readback of selected text channels passed; retain every channel and existing checkpoint, do not recapture solely for another session. K36/K37 remain B pending protected retention or reconciliation of uncovered history, mismatches, candidates and missing channels; actual lifecycle UAT and authorization remain separate. Cross-repository UAT 47646844407 success; Bot CI 47646844415 in progress when checked.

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
1. The selected 19-ticket batch has passed external verification; do not rerun it. Privately review four name-only candidates and five missing tracked channels, reconcile the 37 attachment-size differences and one game-mention metadata difference, determine thread coverage and protected retention of original channels. No deletion or activation authorization. Keep K36/K37 blocked until the applicable safety/actual acceptance gates pass.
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

## Latest actual archive diagnostics — 2026-12-06 WIB

Owner retry at bot 26017ff: 8 previous receipts successfully resumed without recapture. Remaining 11 failures: 1 attachment exceeds safe bound, 6 attachment exceeds declared size, 3 attachment size mismatch, 1 history changed during verification. Counts remain 8/19, 23 messages, 2 attachments. Fix bot 2b898b7 adds bounded attachment capture (20 MiB per attachment, 32 MiB plaintext archive), explicit identity encoding request, repeat download and SHA-256 comparison on size mismatch, records actual and declared sizes in encrypted evidence and reports mismatches without asserting original attachment size verified. Does not accept unstable attachment bytes or changed message history, nor authorize deletion/activation. Original eight receipts compatible. CI pending. Next action after CI passes: resume same batch, capture remaining channels only; keep mismatch archives as partial recovery evidence, resolve any original-byte or history discrepancies by review/protected channel retention before approval. Do not repeat opening, backup or inventory. No additional blockers closed.

Seller CI follow-up: ab44ec7 run 47644364701 failed local D1 check 146 (expected manual_paid, got manual_paid_adjusted after a refund BEFORE payout). Correct status now compares net commission with the immutable actual consumed payout amount, not original gross commission. Prior-refund reduced payout is fully paid; post-payout reduction creates reconciliation exposure. Regression distinguishes both. New CI pending; no actual financial acceptance or deployment.

## Actual selected ticket archive completed — 2026-12-06 WIB

Owner terminal 2026-12-06 WIB at bot 9ad1042fd12030d28cd097b5c160289fb22098d4: selected=19, captured=19, verified=19, failed=0, resumed=18, messages=1636, attachments=95, attachmentSizeMismatches=37, mentionGamesMismatches=1, unreviewed=4, missing=5, threadsCovered=false, archiveComplete=false, deletionAuthorized=false, activationAuthorized=false, productionChanged=false. Both observed mention_games values retained in encrypted evidence; 37 original attachment sizes remain unverified. Scoped actual external archive/readback of selected text channels passed; retain every channel and existing checkpoint, do not recapture solely for another session. K36/K37 remain B pending protected retention or reconciliation of uncovered history, mismatches, candidates and missing channels; actual lifecycle UAT and authorization remain separate. Cross-repository UAT 47646844407 success; Bot CI 47646844415 in progress when checked. Counts unchanged: 333 T, 10 L, 30 B. No production mutation or release.

## Candidate finance and offline archive review follow-up — 2026-12-06 WIB

Candidate cc6b790b8b4630cc2cc392899977698caf5c16f5 adjusts manual/simulation payout-history reconciliation to compare immutable actual paid amount against current net entitlement and valid facts; tests/seller-payout-manual.test.mjs covers a pre-payout refund, reduced reapproval, then later refund; tests/seller-financial-reconciliation-period.test.mjs covers review with zero known overpayment. Candidate CI not yet confirmed; actual cash/ledger acceptance still required.

Bot 9ad1042 actual archive capture plus Bot CI 47646844415 and cross-repo 47646844407 passed. Bot candidate 7a41a5c333cd993b6b14005bb13aad317c3fa22b adds offline --review-existing mode to scripts/owner-discord-archive-batch.js for existing encrypted ciphertext and receipts, private per-channel discrepancy/candidate/missing-record report, and src/tests/ownerDiscordArchiveBatch.test.js negative-path tests. No recapture, remote recheck, publication, deletion or activation. CI and actual offline review pending.

No state promotion: 333 T, 10 L, 30 B. Do not rerun archive publication or opening balance. Before protected rollout, verify new CI, privately review unresolved archive scope, and schedule one coordinated Owner acceptance session for actual web/bot/finance gates. No new automation, PR, force push or production mutation.


## Coordinated remaining acceptance — 2026-12-06 WIB (19:08 session)

Verified exact website a2f915490ab8cdbbfd3c01766783388b8c603d77 security job 146075820431 (run 47647445957): 393/393 source tests, secret history scan and release-tool audit passed; Pages run 47647445963 succeeded; local D1 stage still pending when checked. Bot 7a41a5c333cd993b6b14005bb13aad317c3fa22b CI 47647399238 job 146075375562 passed 478/478 including offline archive review. The previous cross-repo run passed 60 tests but pinned web d71e0372, 43 commits behind the current candidate. Updated the existing workflow (not a new automation) at bot f9922e5a2c3ae9f0c08e011c4d5773b765ac7398 to pin a2f9154 and include four existing seller suites; run 47647853875 job 146076829541 passed 85/85, including manual payout and reconciliation. New bot CI 47647853883 pending at inspection. Website main deploy 47570087651 failed the financial migration evidence guard; no migration or deploy performed by that failed job. Railway production nexoraid-bot last reported successful deployment 2026-12-05 08:13 UTC, not verified candidate parity. No changes to either production environment.

Keep 333 T, 10 L, 30 B. A prior CI result is not evidence of actual financial operations. The manual payout candidate requires the alternate schema, exact flags and no simulation coexistence; do not activate it by merely enabling flags. Seller reconciliation explicitly does not certify net profit or authorize investor distribution. Review six finance gates together with current real costs, seller grants, eligible receipts, refund reductions, payouts and investor agreement/basis; if no actual qualifying transaction exists, record not exercised rather than inventing one. Original accepted policy remains unchanged. Source pointer/test/run hints are discovery only; K02/K03 require actual item-level mapping and validation, including distinguishing manual procedures from automated tests.

### One coordinated Owner UAT packet — no repeat backups, fresh target or archive publication

**A. Private archive safety (K36/K37).** In the existing bot Codespace, use the already accepted private checkpoint, not a new capture. Bot offline review code passed CI at 7a41a5c; ensure the intended reviewed ref is current and CI is green. Run:

```bash
cd /workspaces/nexoraid-bot
git fetch origin release/final-stable-candidate &&
git switch --detach origin/release/final-stable-candidate &&
DIR="$HOME/.local/state/nexoraid-bot-backup" &&
node scripts/owner-discord-archive-batch.js \
  "$DIR/DISCORD-CHANNEL-REVIEW-52bd5e95-df4d-40b1-9438-f38a2173c4ce.json" \
  "$DIR/owner-rsa.pem" "$DIR" --review-existing
```

Review output privately: 37 original attachment-size discrepancies, one mention_games discrepancy, four name-only candidates, five missing tracked channels, thread/history coverage. Identify records requiring protected retention, ensure original namespace/channels remain accessible and exclude unresolved channels from deletion/reuse. Only report aggregate review result, not private report or key. This command does not authorize activation/deletion.

**B. Finance + security (D22,H05,H08,H43,K39,K40,I17,J24).** Inspect actual eligible Seller accounts (both dual-role workers), rates and proof of receipts, known product and operating costs, completed refund adjustments and any actual payout receipt; reconcile against external statements privately. No invented sale, cash movement, expense or investor agreement; do not use production as test DB. Verify approved signed investor agreement and actual distributable-profit basis or explicitly leave held. Rotate only the approved scoped release/bridge credentials in their existing protected stores, coordinate both ends while writers are frozen, verify distinct machine/actor keys, membership token, OAuth, invalid-old-key rejection and no logged secret values. Existing offline recovery key attestations need not be repeated. Missing or inaccessible credential controls stay blocked.

**C. One live UAT matrix (K29–K35,K37,K38,G23).** Use an isolated authorized staging database and Discord test guild/accounts, with exact candidate SHAs, not production synthetic orders. OAuth login before guild join; customer nonmember checkout, invoice Rp500 fee, join then one auto-ticket, multiple orders one channel and one embed/order, replay/restart duplicate protection. Verify actual official QRIS merchant scan and approved real receipt/settlement separately (no fabricated bank transfer or staging claim marked as real). Exercise all five roles, cross-account denial and Owner-only verify/completion/close/reopen/delete. Worker ON/OFF in Discord and web, fair assignment/queue, handoff and commission, ticket close with verified transcript, reopen, scoped deletion only of disposable UAT ticket; no legacy deletion. Music listen live: play/queue/pause/resume/skip/stop, reconnect, compare audible speed and stutter and record measured latency. Log per-ID PASS/FAIL/NOT RUN and exact tested SHA/environment, sanitized evidence only.

**D. Final exact-SHA preflight and cutover (J32–J35,K42–K46).** Freeze final code; verify source, browser, local D1, security, mandatory native bot and paired contract on pinned revisions; no promotion if any blocker unresolved. Reuse existing approved target and private evidence. If the release gate requires the new exact candidate receipt, run only the existing read-only command once after final candidate is pinned, in web Codespace:

```bash
git fetch origin release/final-stable-candidate &&
git switch --detach origin/release/final-stable-candidate &&
bash v4/scripts/codespaces-archive-plan.sh --verify-opening --resume "$PRIVATE_APPROVED_PLAN_DIR"
```

PRIVATE_APPROVED_PLAN_DIR must be the actual existing archive-plan directory, never a newly created path. No --prepare-opening, backup-only or fresh resource recreation. Keep source and legacy data. Use existing protected Cloudflare/Railway release gates, approved exact target/evidence and verified secret custody. The existing bot target fresh-20261205-v28 must be authorized using the documented plan-existing/authorize-existing procedure with real private receipt only after archive/obligation safety passes. Both candidate branches can be promoted by non-force fast-forward only after comparing with current main and confirming all pre-release gates. Do not use main's older failing migration run or a docs-only CI as deployment authorization. Keep maintenance ON while binding/deploying both components, verify exact SHA/bindings/schema, protected approval and production smoke (no fake order), reopen only after all applicable acceptance and Owner signoff. If any step fails, preserve freeze and stop; no deletion, restore-over-live or gate waiver. Final checklist must reflect actual individually accepted items, not simply 343 covered or a passing CI count.

### D1 gate follow-up in the same session

Exact web a2f9154 run 47647445957 local-D1 job 146075820232 failed after 146 successful assertions: test expected manual_paid after the third refund, which occurs AFTER payout. Existing unit suite distinguishes a reduced reapproved payout (manual_paid before later refund) from a subsequent reduction (manual_paid_adjusted and exposure). Corrected real D1 fixture to assert both states at the correct times; manual gate count increased 150→151, simulation remains 145. No finance code, policy, schema or live state changed. The corrected candidate must pass fresh CI; do not treat the prior run as green. Bot f9922e5 CI 47647853883 completed successfully, cross-repo 47647853875 passed 85/85. Re-pin cross-repo to the final web test revision after this change. Counts unchanged.
