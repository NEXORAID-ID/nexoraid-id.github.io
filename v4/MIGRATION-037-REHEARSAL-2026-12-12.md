# Migration 037 rehearsal — 12 December 2026

## Scope

The existing v4/migrations/0037_payment_recovery.sql was audited and used once in a local synthetic D1 rehearsal. No second migration was created, no migration 001–036 was modified, and no remote flag or production binding was used.

The candidate contains only:

- replacement of refund_only_before_work for paid requested direct-checkout orders without assignment;
- replacement of attachment_quota to allow bounded rejected-payment evidence replacement;
- paid_requested_refund_v37 capability marker view;
- payment_attachment_retry_v37 capability marker view.

Non-joki completion without an assigned worker is not implemented by this migration. The existing assigned-worker/business-policy guard remains unchanged and requires a separate Owner-approved schema/policy decision; it is not silently folded into 037.

## Evidence

- Existing targeted source tests: 25/25 passed across checkout-integrity, financial-migration-gate and reconciled-finance-schema tests.
- Local D1 state was first migrated through 0036 only.
- Foreign-key check after schema 036 returned no rows.
- The existing 0037 SQL was then applied to that local synthetic state. All six SQL statements succeeded.
- Read-only catalog query confirmed triggers refund_only_before_work and attachment_quota plus views paid_requested_refund_v37 and payment_attachment_retry_v37.
- Release-intent matrix passed: ordinary push holds schema 037; incomplete dispatch approval throws; workflow dispatch with automatic backup, writer freeze and maintenance enabled permits only the protected deployment stage.

## Required before any remote execution

1. Exact current main SHA and exact pending migration digest.
2. Protected workflow dispatch with Owner-authorized writer freeze and maintenance confirmation.
3. Exact encrypted backup, external copy, checksum/manifest, isolated restore and financial reconciliation evidence bound to the candidate SHA.
4. Protected approval and post-migration read-only schema/data reconciliation.

This rehearsal is not production migration approval and does not change maintenance, deployment, data or credentials.
