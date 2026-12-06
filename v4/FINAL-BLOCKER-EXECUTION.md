# Final blocker execution — 37 acceptance dependencies

Status: NO-GO for production. 336 related isolated evidence rows, 37 B, no C/U/L. This is not a new checklist, new business policy or approval. Do not close blockers on a synthetic fixture, historical documentation, deployment SUCCESS alone or a verbal assumption. Current production stays maintenance ON. Do not expose actual keys, identities, payment evidence, customer records or backup plaintext in commits or chat.

## 1 — Owner decisions and private evidence (9 IDs)

- C19, K32: verify configured static Shopee QRIS merchant/account privately; perform approved real payment UAT only with owner authorization, then verify actual received amount and correct invoice. No simulated money counted as a real transfer.
- D21, D22, H08, K39: Owner records approved resale attribution, Seller earned-revenue/commission and payout/approval rules; actual sales ledger matched to approved rules. Join Seller fee remains Owner-defined. Never invent a rate.
- H05, H43, K40: reconcile actual costs, net profit and distributable profit, capital received, outstanding principal and signed investor basis. Existing 70/25/5 applies only to approved distributable basis; do not invent post-repayment terms. Preserve historical finance.

## 2 — Custody and preservation (7 IDs)

- I17, J24: Owner-controlled credential rotation and recovery key custody attestation. Use private provider settings; do not paste keys in repository or chat. No rotation without authorized access and coordinated rollback.
- J13: run existing read-only prepared-target diagnostic using protected Cloudflare workflow and verify current source counts. Historical five active orders and two claims are not automatically trial data; Owner classify and reconcile each privately. Recheck website and bot write freeze and old channel mapping. Reuse existing prepared D1 and bot namespace.
- J15, J16, J19, K41: produce binding/source-matched encrypted backups using existing release tools; preserve original D1 and volume; verify ciphertext digest and independently restore into isolated target, compare schema, records and transcript manifests, and keep private recovery evidence under Owner custody. Railway provider backup listing observed zero registered backups/schedules; even a provider snapshot would not replace the encrypted off-host restore requirement. Do not provision another target or restore over production.

## 3 — Exact candidate and acceptance (12 IDs)

- K02, K03: verify each of 373 canonical rows against exact source path, named test, actual assertions and evidence at final paired heads; distinguish related coverage from complete acceptance. Record residual gaps honestly. Current structural register validator is not an acceptance proof.
- K29, K30, K31: dedicated authorized Discord test guild/accounts; OAuth actual callback, nonmember checkout, five-role mapping and permission. No production credentials reused in staging.
- K33, K34, K35, K36, K37: test actual channel/embed creation, one active ticket per customer, multi-order, ON/OFF and assignment, Owner-only completion/close/reopen/delete, archive/transcript recovery, no mutation of legacy channels. Use test guild and preserve historical channels; no real customer deletion.
- G23, K38: actual voice listener acceptance for play/pause/resume/skip/stop, stable tempo, interruption recovery, measured latency and stutter observations. Native smoke and mock playback are not listener acceptance.

## 4 — Guarded promotion and release (9 IDs)

- J32, J33: freeze exact paired candidates, rerun full web/bot/security/D1/contract gates; record Owner release authorization and protected deployment approval. Fast-forward only after all prerequisite gates for promotion. No force push or automatic branch deletion.
- J34, J35: deploy through guarded Cloudflare/Railway workflows with maintenance ON; preserve prior release and schema-compatible rollback. Existing migration backup gate stays mandatory.
- K42: separate Owner cutover approval after exact fresh-target parity, source reconciliation and verified backups. Do not change binding or BOT_STORAGE_DIR early.
- K43, K44: verify exact deployed SHA and schema, actual read-only health and approved production smoke. Candidate CI alone cannot certify deployed runtime.
- K45, K46: maintenance OFF only after actual production readiness and Owner approval; final signoff only on complete 373-item evidence, not 336 related tests. Final release may need coordinated stages while maintenance remains enabled; never mark downstream release steps complete before execution.

## Current safe next actions

1. Complete exact-head CI and targeted source/acceptance review, in parallel with Owner private evidence collection.
2. Run read-only source/target preflight and reconcile actual obligations. Obtain verified off-host backup/restore before financial migration or binding change.
3. Stage live test-guild UAT using isolated resources. Capture aggregate evidence and approved sanitized proof; do not commit credentials or customer identifiers.
4. Obtain explicit release/cutover approval and follow protected gates in sequence. Do not use this runbook as authorization.

## 2026-12-06 — exact integrated baseline and additional freeze safety

Web de9be57 passed CI 47611223183 and local D1 47611223142; bot 4a35b4c passed CI 47611241480 and exact cross-repo 47611241489. The new source changes strengthen both trial and real archive paths: active delivery leases, unexpired dashboard commands, unresolved claimed commands, and pending closure fences block preparation and cutover. Expired unclaimed commands cannot execute; terminal receipts remain in the historical archive and uncertain outcomes still need Owner archive review. Tests are isolated; new-head CI required. Canonical checklist is now tested directly in the source suite, including explicit live-count and duplicate summary rejection. This is structural validation, not K02/K03 full acceptance.

Railway volume backup API attempted as supplemental protection on 2026-12-06: provider rejected it because workspace is not Pro; no backup, plan change, or mutation occurred. No upgrade was requested. Continue authorized encrypted off-volume procedure; an external private host and key custody are required. J15/J16/J19/J24/K41 remain B. No production dispatch, credentials, business policies, or data changed.

## Owner QRIS evidence update — 2026-12-06

C19 is no longer blocked: Owner-confirmed static QR was decoded, CRC verified, and all modules match existing `assets/nexoraid-qris.svg`. 36 blockers remain. K32 still requires an authorized real payment and settlement/invoice verification. Earlier 37-item inventory above is historical. No funds transferred or destination changed.

## Seller policy clarification — 2026-12-06

Owner confirmed two optional Seller modes, one mod menu for each Seller who works as Penjoki, unchanged normal joki split and average 5% product/non-joki selling commission on selling price. See SELLER-POLICY-OWNER.md. Existing mutually exclusive role handling needs a safe capability model; do not turn on either resale earnings or dual-role privileges through documentation. Four Seller blockers remain pending implementation and acceptance. No production data changed.

## Approved Seller default — 2026-12-06

5% default on selling price, Owner-editable per SKU. Both existing workers originated from Seller. Earlier average-only language superseded by this approval. Preserve existing roles, commissions, and orders while implementing independent capabilities. Actual account mapping, dashboard, attribution, immutable ledger and payout acceptance still required.
