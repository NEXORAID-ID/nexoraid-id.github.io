# Owner clarification — Join Seller (2026-12-06 WIB)

## Owner reconfirmation — 2026-12-07 WIB

- Non-joki product sales attributed to a Seller: standard commission **5% of selling price per order**, excluding the Rp500 checkout service fee. This is a Seller sales commission, not the separate fulfillment-worker fee.
- Example: base Rp9.000, service fee Rp500, buyer invoice Rp9.500, Seller commission Rp450, NEXORAID share Rp8.550 before fulfillment, supplier cost and operating expenses; the Rp500 fee is separate. At base Rp500.000, Seller commission Rp25.000: no Rp10.000 cap on Seller sales commission.
- Recognition requires completed, Owner-verified orders; do not accrue self-purchases, duplicate sales, or unverified transfers. Preserve existing immutable attribution and historical commission snapshots. Normal joki split and transfer rules remain unchanged. Existing explicitly Owner-approved rate overrides remain auditable; no new override is inferred from this confirmation.
- Owner also clarified that rental is always available and the non-joki Rp10.000 invoice minimum is not a selling-price rule. Their removal needs a verified migration of the old rental guards and finance constraints; this note does not change production data or authorize bypassing the release/backup gate.

## Confirmed by Owner

- Seller may choose to sell NEXORAID products only, or sell products and also work as Penjoki. Choice is optional.
- NEXORAID provides one mod menu for each Seller who acts as Penjoki.
- The existing normal joki split remains unchanged: 60% Penjoki / 40% Owner (the existing 40/60 arrangement). Existing separately approved transfer rules stay unchanged.
- Sales commission for eligible products or non-joki services defaults to 5% of selling price; Owner explicitly approved editable per-product/service overrides in the Owner dashboard on 2026-12-06.
- Join Seller fee remains Owner-defined.
- Owner confirms both current Penjoki originated from Join Seller. Preserve their existing worker assignments, historic commissions, and Seller membership; map the two actual accounts from verified records before granting capabilities.

## Implementation constraints

Current web role model uses one effective role; the existing Seller approval endpoint denies members with Penjoki role. Keep this restriction until independent Seller/worker capabilities, authoritative Discord validation, scoped dashboard/API authorization, session invalidation and dispatch checks are implemented and tested together. Do not turn a sales-only Seller into a worker or grant extra Owner privileges. Provide one auditable entitlement per eligible Seller-worker; no license credentials in logs or public tickets. No assignment capacity or entitlement duration policy inferred.

A resale sale must be attributed to a specific eligible Seller, independently from the buyer and fulfillment worker. A Seller's own purchases are not proof of sales. Actual commission requires the approved 5% default or an Owner-configured per-SKU override, snapshotted with immutable verified sale attribution; use item selling price, not checkout fee, supplier cost or gross invoice including fees. Do not automatically convert a joki sale to non-joki commission or double-pay. Earning trigger, rounding, refunds/reversals, attribution mechanism, and Seller payout rules must be confirmed and tested before activating ledger. No arbitrary override may be supplied by a buyer or Seller. Owner-only rate changes must be audited and affect future eligible sales only.

The candidate quote helper validates an explicit rate in basis points and exact integer-rupiah multiplication. It defaults to 500 basis points when no override is supplied and deliberately returns null for invalid rates, non-eligible categories, or a fractional-rupiah result pending a rounding decision. The trusted server must resolve the effective rate; this helper is not an exposed API. It does not authorize, persist, accrue, or pay commissions. No production migration, grant, mod menu provisioning or money movement is authorized by this document.

## Open acceptance

D21 (sales stats), D22 (commission/payout), H08 (earned revenue) and K39 (actual policy acceptance) remain blocked until the remaining policy choices and actual implementation/evidence are complete.

## Candidate rate management implementation

`v4/candidates/seller-rates.sql` is isolated only; `SELLER_RATE_CANDIDATE_ENABLED=true` and verified candidate schema are required. Owner GET/POST `/api/business/seller-rates` is scoped through existing business authorization. Each change appends an immutable version and atomic audit event with expected revision; no historical order is rewritten. Dashboard supports percentage up to two decimals, with a reason for changes. Trusted rate resolver returns default 500 bps absent override; explicit zero is preserved. No automatic sale accrual, no production schema change, no Seller or worker grant. Pending rounding and earning/reversal rules remain separate.

## Isolated dual-role program candidate

Separate append-only Seller program grants preserve the existing effective primary role and worker dispatch. Owner can grant/revoke program capability for an existing worker after checking current Seller + Penjoki Discord roles, or manage an existing Seller's program capability. Self status rechecks current database role, suspension, grant revision and Discord role membership; no broad role change or additional order visibility. Candidate flag `SELLER_PROGRAM_CANDIDATE_ENABLED=true` and candidate schema required. One mod-menu entitlement is exposed for a verified dual-role account (not proof of delivery). Existing seller-only purchase endpoints unchanged; this grant controls the new program only. Actual identities of the two existing workers must be selected by Owner from records before a live grant. UI available for review rows and account status. No actual mod-menu credential, accrual, payout, or production mutation. CI pending.

## Isolated sale attribution candidate

Manual Owner-confirmed attribution before payment is a conservative candidate workflow, not a new mandatory commercial policy. One immutable attribution per order, separate from buyer and worker, excludes GTA, Join Seller, self-purchases, prior receipts/claims and refunds; canonical fixed-price direct invoices only. Server reads fee-exclusive base and current approved rate, checks revision and Seller capability in the write, and audits atomically. Seller-only read list excludes customer identity, notes and other sellers. Refunds are flagged for review, not automatically reversed. Attribution is not an earned commission, payable balance or payout; no money moved. Candidate schema and all three flags required. CI pending.

## Commission review journal candidate

Owner can inspect and append a reviewed exact-rupiah commission only for a completed attributed direct non-joki order with actual matching receipts and existing fulfillment settlement, no refunds or unresolved claims. Snapshot uses the attributed base and rate, excludes checkout fee, and prevents review exceeding the available principal after fulfillment (a protective review hold, not a new commission rule). Fractional results are held for rounding approval. A later refund immediately displays a hold without rewriting historical review. Review is explicitly not earned/payable and cannot move cash; payout integration, accrual/reversal rules, actual cost reconciliation and Owner approval remain separate. Candidate schema and all four flags are required. No production activation.

## Isolated earning journal and payout reservation candidate

Owner-confirmed exact reviewed commissions can be appended to a separate candidate earning journal, only while current completion, receipt, settlement and refund conditions remain valid. Seller can reserve an entire positive journal entry once for a test payout intent; Owner may approve or reject the reservation, never record it as paid. Rejecting a pending intent releases the reservation. Refund or other loss of eligibility dynamically holds the entire entry even after approval; no automatic reversal/debt policy is inferred. No real cash ledger, payable production balance or investor distribution changes. Seller statistics report attributed orders separately from actual completed paid orders, and held/reserved/unreserved candidate journal amounts. APIs and dashboards require all five candidate flags and complete isolated schema. Whole-order reservations are a deliberately limited candidate implementation; fractional/partial payout and settlement accounting need acceptance before production. No data or credentials exposed. New-head CI pending.

## Isolated transfer simulation and cash reconciliation

A sixth candidate flag `SELLER_TRANSFER_SIMULATION_ENABLED=true` plus the isolated `seller-payout-transfer.sql` schema enables only synthetic transfer records. No bank integration and no actual transfer. Owner confirmation and approved reservation are mandatory; exact amount comes from the reservation, not the request. Eligibility and refund hold are rechecked, references cannot collide across cash ledgers, and closed periods reject writes. Synthetic payout is included in the isolated consolidated cash view. Later refund marks the recorded amount as reconciliation exposure, preserves the immutable record and does not invent a debt/reversal rule. Existing reservation ledger includes simulated settled reservations; separate transfer history identifies them. Full-order only. Actual cash recording/reversal and final accounting acceptance remain gated.

The synthetic transfer endpoint is additionally restricted to a trusted `PUBLIC_ORIGIN` with a reserved test hostname (.example, .invalid, localhost or loopback). Normal production and arbitrary staging origins are rejected even if the feature flag is accidentally set. This does not authorize applying candidate schema to any real data.

## Isolated financial reconciliation report

Owner-only read endpoint `/api/team/seller-financial-reconciliation?month=YYYY-MM` and dashboard require the complete synthetic-transfer gate, including reserved test origin. One database snapshot separates settlement gross/fulfillment cost, recorded order cost basis, operating expense, completed refunds, recognized seller commission, and payout cash movements. The candidate margin subtracts commission once at journal recognition; cash payout does not reduce margin a second time. Missing costs, missing/duplicate cash references, unrecorded attributed commissions, held journal amounts, and post-transfer refund exposure are explicitly flagged. Current exposure is lifetime/current, not silently treated as historical month-end. Report is not certified net profit and cannot authorize investor distributions; no policy changes or production migration. CI pending.

### Monthly reconciliation timing and integrity

The synthetic report now flags settlement-order duplication, costs and seller journals recorded after the selected month, invalid cash-event dates, and a cash opening not preceding the reporting interval. Late costs remain visible in the current recorded-cost margin; late journal amounts are informational for the original settlement month and recognized only in their actual journal period, not deducted twice. The report remains a current snapshot, not a locked historical financial statement. No new rounding, reversal, payout or investor policy, and no production writes. CI must verify the exact candidate commit.

### Investor distribution isolation fence

The Owner distribution API refuses actual-distribution writes when candidate ledger or transfer flags are enabled, or either candidate table is present (even after flag disable). Schema inspection failures hold the write, and the atomic INSERT checks candidate-table absence again. The isolated ledger schema adds an unconditional database trigger to reject direct distribution inserts. The Owner dashboard keeps historical distributions readable and hides the distribution form while held. Legacy noncandidate accounting remains unchanged; no actual profit certification, agreement, or distribution approval is implied. H05/H43/K40 remain blocked.

### Candidate ledger status separation

Ledger API exposes five mutually exclusive journal buckets: unpaid/unreserved, unpaid/reserved, unpaid/held, simulated paid clear, simulated paid held. Existing aggregate fields are retained for compatibility; UI uses the disjoint buckets and distinguishes transfer from approval. Persisted simulated transfer history remains visible in ledger even with transfer flag disabled. Candidate schema requires the investor isolation trigger and rejects journal/reservation/decision timestamps preceding the preceding event. No new commercial payout or reversal policy; no real transfers. Exact candidate CI pending.

### Attribution database guard

Isolated candidate schema now enforces persisted order identity, canonical fee-exclusive base, quoted unpaid state, no claims/receipts/refunds, current exact rate including zero, current Seller program revision and database role/suspension, and non-retroactive timestamps at insert. API remains the authority for Discord membership, Owner permissions and catalog eligibility; the trigger alone does not verify Discord or authorize business actions. Candidate readiness requires the new trigger. Review cannot precede attribution. Tests exercise direct SQL forgery and stale/future revisions. No production migration or new commercial policy.

## Owner-approved final commission decisions — 6 December 2026

Nearest rupiah (half-up for positive amounts), proportional reduction on refunds, payout request at any time with Owner approval. Supersedes earlier rounding/refund uncertainty. Implementation uses cumulative retained selling principal times immutable snapshotted rate, rounds once to nearest rupiah, and subtracts retained commission from original commission. Principal-first allocation follows existing checkout ledger; refund of service fee above principal and overpayment-only refund do not reduce commission. Immutable completed refunds are projected as event-date adjustments, not second cash movements. Original journal remains unchanged. Simulated payout exposure is the excess over retained commission, not the entire historic transfer. Candidate still conservatively holds refunded orders and prior reservation decisions until safe reduced-balance reservation lifecycle is completed; no automatic debt collection, real transfer, or production activation. Whole-order request anytime with Owner approval remains available for eligible non-held entries. New CI pending.

### Reduced payout reapproval

Following the approved proportional-refund policy, a previously earned order with verified financial facts can request its retained positive commission even after refund. A reservation for a different amount is stale; a new request and fresh Owner approval are required for the exact server-derived balance. A full refund or invalid financial facts yield zero payable. An immutable per-order consumption marker is written atomically with the synthetic transfer, preventing duplicate payouts even when the transfer feature is switched off. Historical gross journal buckets remain informational, while the UI exposes actual candidate requestable/reserved amounts separately. Real payouts and pre-accrual refund recognition are not activated by this candidate; no collection of overpaid amounts or production data mutation.

### Refund before review or initial accrual

Completed orders with verifiable full invoice receipts (net of overpayment returns), valid settlement and no cancellation refund or unresolved claim can be reviewed after partial/full completed-order refund. Gross original commission is recorded once and cumulative reduction determines retained payable; zero remains auditable but cannot be requested. Review exposes retained commission. Refund adjustments recognize at the later of refund event and journal recognition, preventing a credit in a period preceding the expense. Historical gross hold field is retained for compatibility, not a prohibition on valid reduced payout. Candidate-only and no real transfers. Full production acceptance pending.

### Local D1 acceptance rehearsal

Added 29 real local D1/workerd checks in tests/d1-seller-runtime.mjs, using synthetic accounts, a real local checkout and payment-proof endpoint, seeded work evidence and database-triggered settlement, pre-review refund, concurrent reservation and simulated payout, reduced reapproval, consumption and investor isolation. Six candidate schema files are applied only to temporary local state by the existing CI gate. New gate expected 144 checks; exact run must pass before relying on evidence. No remote D1 writes.

### Alternate manual payout receipt candidate

Separate from synthetic transfers: the Owner may attest an external transfer already made against a current approved intent, exact amount, unique bank reference and actual transfer timestamp. This route does not initiate or verify a bank transfer. It refuses simulation coexistence, invalid chronology, closed periods, stale amount and duplicate consumption. Journal cash event uses transfer time, audit uses record time. Candidate alternate schema only, no production migration/configuration or transfer. UI and release gate integration remain required. Tests use actual migration schema in memory with synthetic receipts. CI pending.

Manual receipt dashboard follow-up: Owner-only catalog exposes capability only with verified alternate schema; Owner form checks exact actual amount, unique reference, WIB timestamp and explicit external transfer confirmation. Seller sees own receipt history and separate recorded paid/exposure totals. No automatic bank action, no production configuration or activation. Manual receipt route name corrected; pending CI and actual acceptance.

Manual payout accounting follow-up: same read-only monthly reconciliation supports alternate manual receipts, using actual transfer timestamp rather than recording timestamp. External payout is cash-only, never second expense, distinct from simulation. Still not certified net profit or investor distribution authorization. Added cross-period and migrated schema test. No production activation.

## Single proposed migration 0029 — manual payout path

`v4/candidates/0029_seller_finance.sql` consolidates the six already-reviewed Seller schemas in dependency order (rates, program, attribution, review, earnings/reservations, manual external receipts). Manual fixture now uses this exact bundle on the v28 migration baseline in actual local D1/workerd; separate synthetic simulation fixture stays isolated. A source regression requires byte-for-byte equivalence to the component SQL. No candidate simulation schema in the manual bundle. The bundle still retains the investor write hold. It is intentionally not yet in the automatic production migration directory: the existing prepared Fresh Start target and receipts are schema 28, and installing this changes exact migration inventory, cash view and investor behavior. Before moving it into v4/migrations, reconcile source/target classification, exact schema receipt and protected migration authorization; no remote SQL has been executed. Do not recreate target or repeat zero opening. CI pending on exact new head.

## Registered migration 0029 and existing target upgrade

Migration `v4/migrations/0029_seller_finance.sql` is now part of the official candidate migration inventory, with manual receipt mode only. The prior component bundle remains a byte-equivalence reference, not a separate production install. The actual prepared target has not been upgraded yet. Existing Owner script now supports `--upgrade-prepared --resume PRIVATE_APPROVED_PLAN_DIRECTORY`; this checks frozen source, unchanged original encrypted archive, original private receipt, exact target schema/rows/opening, and provider identity before applying only 0029 to the existing distinct target. It re-verifies schema 29 and source after the change. No database creation, zero opening insert, source migration, binding change or deployment. Run only after exact CI and review; keep original receipt. `SELLER_FINANCE_ENABLED=true` explicitly enables all six existing finance switches in protected deployment configuration; default false, synthetic transfer always false. Investor distribution remains held pending separate reconciled basis/actual agreement. No actual activation or payout claimed. Earlier candidate-only statements are historical.

## Owner policy supersession — 2026-12-08 WIB
The capped Rp10,000 non-joki fulfillment fee is abolished for new `other` settlements after schema 32. Non-joki worker share is zero, and the Owner receives the base before costs and attributable Seller sales commission (default 5%, excluding the checkout fee). Rp500 checkout fee remains unchanged. Existing completed settlements and payouts remain immutable. The old explicit Join Seller enrollment fee is a distinct mechanism; no change to enrollment price is inferred. Investor remains on hold; the separate new refund policy (all commissions cancelled on refund) requires its own implementation and tests and is not claimed complete here.

## Refund policy and investor pause — 2026-12-08 WIB
Schema 33 disables investor mutations without deleting histories. Schema 34 makes first actual order refund cancel the full commission entitlement; any remaining amount is held separately for reconciliation, not a commission. Refunds of excess payment alone are corrections, not cancellations of the order principal. Existing paid cash and immutable settlement rows are retained; positive recovery exposure is reported and payout eligibility is rechecked, not treated as a new automatic transfer. Legacy pre-34 fixture tests remain for historical regression only. New production release requires complete report/UI integration and exact paired CI.

Refund-effective worker earnings are used in payout, the worker dashboard and Owner team member summaries. Owner aggregate refund recovery is summed per worker, so another worker's entitlement cannot conceal an existing overpayment. Historical settlement totals are retained separately. No external cash transfer is initiated.

The report distinguishes current refund-eligible margin from historical recognized cash and settlement figures. Refunded orders contribute no eligible Owner income; recorded costs are retained, and missing actual costs remain explicitly uncertified.
