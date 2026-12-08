# Remaining Owner release candidates — schema 29

This is a preparation record, not a release or a production migration. The previous production database must remain unchanged. Do not add candidate scripts to migrations/ or turn off the financial release gate.

## Low non-joki invoices
The offline rehearsal preserves order_finance and all dependent view/trigger definitions while removing only the Rp10,000 minimum and retaining a positive base amount and the immutable Rp500 fee. Inbound FKs from receipt, refund and cost tables prevent an unreviewed rebuild. The offline rehearsal uses in-memory SQLite only. A D1-compatible migration with FK preservation must be rehearsed separately. Do not copy its foreign_keys=OFF procedure to D1.
After that migration, update all three API paths (direct-checkout.mjs, auto-fixed-invoice.mjs, operations.mjs); do not change the commission cap MIN(10000,base_amount), the payment receipt rules, or historical invoices. Test single/cart/Discord checkout, stale price guards, exact receipt, refund and settlement. Positive base and fee-exclusive commission stay mandatory.

## Dynamic catalog and inventory
The existing catalog-inventory.sql candidate is additive and must not seed guessed stock. New catalog rows require a canonical SKU registry and the same validation for the public catalog, customer cart, pricing snapshots, bot checkout, promotion, seller attribution and product images. Existing static SKUs remain stable. Build and validate a combined schema candidate before promotion; no fictitious product records or available stock.

## Rental always available
Distinguish supplier on-demand fulfillment from capacity-managed rental. Existing reservations cannot be removed or reclassified automatically. A future policy flag requires explicit fulfillment attestation, consistent availability across storefront/web/bot and preservation of existing obligations. Do not set arbitrary high stock.

## Release sequence
1. Complete exact migration candidate, dependency and schema inventory checks.
2. Rehearse on isolated local D1; compare existing receipt/settlement/refund/cost/attachment totals and FK checks, with low-price and stock race fixtures.
3. Owner-authorized encrypted backup and restore evidence with exact migration digest. Existing freeze gate remains required.
4. Apply only after acceptance; verify production health and authenticated read-only Owner views.
5. Actual UAT requires authorized user session, not fabricated paid transactions. Do not mutate real customer orders just to test. Collect mobile/desktop browser timings and report the sample size and environment.

No migration is promoted by this document.

## Additional schema candidates
`dual-role-handoff.sql` preserves the existing handoff guard except the blanket management exclusion, and retains the active worker-role downgrade guard. `rental-on-demand.sql` keeps legacy capacity and reservations intact and records separately any new supplier-on-demand commitments after an explicit fulfillment policy. No policy rows are seeded. The rental API, catalogue projection and fulfillment UI must be integrated and rehearsed before activation. These are local candidates, not production migration files. Do not bypass the financial release gate.

## 2026-12-08 — FK-on low-price migration research
A second candidate generator now discovers inbound foreign-key dependencies from the exact schema 30 fixture, copies and compares rows in both directions, drops children before parents, recreates original tables/indexes/views/triggers, and preserves foreign-key enforcement. It refuses cycles, hidden/generated columns, staging collisions and unexpected schema. Existing CI includes an isolated D1 scratch rehearsal; full populated SQLite fixture regression is also included. No active migration or API minimum-price relaxation is supplied. Confirm CI, real D1 populated upgrade and exact API/settlement regressions before promoting a numbered migration. No production data was read or modified.

## Schema 31 release candidate
The numbered migration is derived from the exact successful synthetic D1 rehearsal output. A schema-only view serves as the readiness marker (no business row is seeded); the deterministic generator must reproduce the checked-in file byte for byte. The local full migration gate now applies schema 31. The financial backup gate, isolated restore and production freeze remain mandatory. No production migration is executed by candidate CI.
