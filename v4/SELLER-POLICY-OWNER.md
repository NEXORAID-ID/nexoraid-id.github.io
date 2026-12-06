# Owner clarification — Join Seller (2026-12-06 WIB)

## Confirmed by Owner

- Seller may choose to sell NEXORAID products only, or sell products and also work as Penjoki. Choice is optional.
- NEXORAID provides one mod menu for each Seller who acts as Penjoki.
- The existing normal joki split remains unchanged: 60% Penjoki / 40% Owner (the existing 40/60 arrangement). Existing separately approved transfer rules stay unchanged.
- Sales commission for products or non-joki services averages 5% of selling price. "Average" is not a universal fixed rate or permission to invent a product-specific rate.
- Join Seller fee remains Owner-defined.

## Implementation constraints

Current web role model uses one effective role; the existing Seller approval endpoint denies members with Penjoki role. Keep this restriction until independent Seller/worker capabilities, authoritative Discord validation, scoped dashboard/API authorization, session invalidation and dispatch checks are implemented and tested together. Do not turn a sales-only Seller into a worker or grant extra Owner privileges. Provide one auditable entitlement per eligible Seller-worker; no license credentials in logs or public tickets. No assignment capacity or entitlement duration policy inferred.

A resale sale must be attributed to a specific eligible Seller, independently from the buyer and fulfillment worker. A Seller's own purchases are not proof of sales. Actual commission requires an explicitly approved rate for the product/service and immutable verified sale attribution; use item selling price, not checkout fee, supplier cost or gross invoice including fees. Do not automatically convert a joki sale to non-joki commission or double-pay. Earning trigger, rounding, refunds/reversals, attribution mechanism, and Seller payout rules must be confirmed and tested before activating ledger. The 5% reference is informative only.

The candidate quote helper validates an explicit rate in basis points and exact integer-rupiah multiplication. It deliberately returns null for a missing rate, non-eligible category, or a fractional-rupiah result pending a rounding decision. It does not authorize, persist, accrue, or pay commissions. No production migration, grant, mod menu provisioning or money movement is authorized by this document.

## Open acceptance

D21 (sales stats), D22 (commission/payout), H08 (earned revenue) and K39 (actual policy acceptance) remain blocked until the remaining policy choices and actual implementation/evidence are complete.
