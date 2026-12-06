# On-demand digital reseller workflow

Owner clarification (2026-12-01): procure supplier products only when a customer places an order; no pre-purchased inventory.

## Required flow
1. Publish retail SKU, duration and on-demand status, never private cost or unsupported stock promises.
2. Confirm supplier availability, resale permission, current cost and terms before accepting payment. If unavailable, block checkout. Preserve the retail invoice and the Rp500 checkout fee; no silent repricing.
3. Customer submits payment evidence; only owner may verify settled funds. Evidence alone is not confirmation.
4. Only after full verified payment, owner/authorized procurement staff may purchase from the supplier. Use a unique purchase reference per order line and quantity to prevent duplicate purchasing; do not retry ambiguous purchases blindly.
5. Store actual supplier cost, supplier reference, evidence, timestamp and actor in restricted records; never expose supplier cost or credentials in public catalog or customer ticket. Do not classify supplier procurement as joki 60/40 revenue share. Any non-joki fee follows owner policy and cannot be automatically deducted twice.
6. Deliver purchased product through the linked private Discord ticket. Record evidence, expiry and terms. Close order only when fulfilled. Do not expose credentials or license keys in public logs.
7. If supplier cost changes or purchase fails, stop and escalate to owner. Do not charge extra silently; offer an agreed alternative or owner-approved refund with audit trail.
8. Gross merchandise margin = retail item amount minus actual supplier cost; checkout fee tracked separately. Net contribution = gross margin + retained fee - actual fees/refunds/other direct expenses.

## Acceptance gates (not yet verified)
- No supplier purchase before owner confirms full cleared payment.
- One purchase per line/quantity, concurrency and restart safe; failure/retry handling.
- No stock claim; maintenance and unverified products remain non-orderable.
- Actual costs and purchase evidence owner-private, financial and Discord records consistent.
- Test successful purchase, insufficient payment, changed supplier price, unavailable product, duplicate click, refund and authorization isolation.
- Existing products and joki assignment unaffected.
- No automatic supplier payment integration is authorized by this specification; manual procurement is the initial workflow. Actual purchases, database writes and deployments are not performed by this documentation.

## Seller referral commission clarification (2026-12-06)

Owner says sales commission for products/non-joki services averages 5% of selling price; it is not a guaranteed fixed rate for every SKU. This is distinct from supplier cost, non-joki fulfillment fee and the existing checkout service fee. Record approved per-SKU sales commission and separate attribution before earning; no automatic double payment. See SELLER-POLICY-OWNER.md. Normal joki commissions unchanged.

Owner subsequent approval: use default 5% with Owner-editable per-SKU rate, superseding average-only rule. Keep server-side authorization and historic snapshots; calculation candidate only, no automatic ledger or payout activation.
