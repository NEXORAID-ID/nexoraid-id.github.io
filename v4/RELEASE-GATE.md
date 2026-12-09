# NEXORAID V4 release gate

Do not declare stable merely because a GitHub Pages deployment succeeds.

## Before production
- Confirm the exact target Worker and D1 database identity; never create a replacement database during redeploy.
- Run npm test and build, browser regression for all five roles, Wrangler dry run.
- Export existing D1 database using v4/scripts/backup.sh in a trusted terminal; keep the private backup encrypted at rest and off-repo. Record checksum. The export may contain session hashes, customer information and private attachments.
- Verify restore in an isolated test database, never in production; validate row counts, foreign keys, money totals, attachment bytes, and invalidate copied sessions. No automated restore-to-production script is provided.
- Confirm the original NEXORAID STORE static QRIS scans to the correct merchant. Static QRIS and owner-only manual reconciliation are the approved final payment workflow; a payment gateway, dynamic QRIS or provider API is not required. Test invoice amount, receipt submission, owner verification, duplicate reference rejection and refund recording.
- Keep legacy HYPEBOTX November history read-only; do not import, map, backfill or reconcile it as a December launch requirement. Do not invent paid transactions or double-credit staff.
- Confirm completed-refund owner-borne policy, seller policy, and supplier/investor accounting rules.

## After deployment
- /api/health must return HTTP 200 with database_ready, schema >= 18 and release matching deployed Git SHA.
- Test owner, management, worker, seller and customer sessions in controlled accounts, including unauthorized paths.
- Test quote, payment, claim, evidence, completion, payout, refund, notification, checkout retry and attachment isolation without actual money transfers.
- Verify bot /weborder health and test bridge with a test order; verify music separately.
- Confirm monitoring, backups, recovery drills and load/security testing.
- If a release fails, preserve database and stop new transactions. Roll back Worker only to a schema-compatible deployment; never apply destructive down migrations or restore over live data without explicit approval and reconciliation.

## Remaining external dependencies
Cloudflare environment configuration, isolated production-like restore and live role checks. CI cannot substitute for these. 

## Ticket queue rollout
- Keep WEB_TICKET_ENABLED=false until both candidates pass integration and live permissions checks. A distinct machine key is required; never reuse or expose the actor key.
- Allow authenticated customer checkout without guild membership; verify membership before Discord ticket delivery, crash-safe channel and message recovery, duplicate prevention, and terminal-order closure. This remains an open gate.

## Mandatory membership verification
- Before promoting, configure DISCORD_MEMBERSHIP_BOT_TOKEN only in Cloudflare Worker secrets (never commit or disclose it); verify API access to the exact guild, member and non-member cases, rate limits and transport failures. Customer checkout is independent of guild membership; staff authorization and Discord ticket delivery must still fail closed without verified identity/roles. Committed idempotent requests remain retrievable. Verify the production Worker secret persists through deployment. Do not deploy this candidate without the credential and controlled staging checks.
- Migration 0013 permits owner-recorded full refund of a paid in-progress order. No automatic transfer, no settlement on cancelled orders. Test actual review flow with dummy transactions only.

- Cash ledger 0014 is a read-only reconciliation view with owner-attested opening cash and duplicate-reference warnings. Do not report it as a finalized general ledger; verify opening balance cut-off, cash vs noncash, double-entry/reversals, cross-ledger duplicates and real merchant reconciliation.

- Approved pricebook adds 22 fixed GTA heist method SKUs and separate Cherax rental SKUs, Joki Coding and VPN. Rental availability remains manual until atomic stock reservation is implemented; do not claim a slot is guaranteed. HyperBoostX remains free standalone, not a paid order. Do not publish top-up prices or activate Christmas promo without actual owner-supplied rates/date/inclusions.

## Additional production guard
The deployment workflow now requires distinct machine and actor credentials and a membership token in the existing cloudflare-v4 environment before migration, without printing any credential. Do not overwrite an existing actor key blindly; use the same authorized key already configured for HYPEBOTX or coordinate a controlled rotation. Ticket lease check rejects terminal orders before Discord side effects; acknowledgement rejects terminal orders. An unavoidable cancellation race after the final check may still leave an unlinked message/channel and requires owner reconciliation; never delete automatically.

## Schema 15 candidate: rental stock and investor agreement
Capacity is owner-attested independent package pools; existing obligations must be deducted, no legacy backfill. Unconfigured service stays manual. New reservations are enforced atomically, cancelled orders release and completed orders hold for 30 days after completion. Pending holds require manual review; no automatic cancellation. Investor capital requires actual receipt and signed agreement reference; existing capital must be attested before new distributions. No actual stock or agreement inferred. Production gates still apply.

## Financial migrations 0016 and newer — mandatory owner evidence
Both CI and manual redeploy run financial-migration-gate.mjs before remote migrations. It reads the actual D1 migration inventory and refuses divergent history. If no new financial migration files exist or all such migrations are already applied, routine deployment is unaffected. Otherwise it prints pending filenames and a SHA-256 digest of exact pending migration contents, then blocks unless the owner has supplied recent evidence for that exact database and migration set.

After obtaining the encrypted off-device backup, verifying its ciphertext SHA-256, independently reconciling source counts/totals and attachment checksums in an isolated restore, set the secret NEXORAID_FINANCE_BACKUP_EVIDENCE in the existing cloudflare-v4 GitHub environment (or the equivalent environment variable in the trusted manual terminal). JSON fields: database_id, migration_digest, pending_migrations (ordered array of filenames), backup_sha256 (ciphertext digest), verified_at (ISO UTC timestamp no older than 24 hours), external_encrypted_copy, isolated_restore_verified, independent_totals_matched, attachment_checksums_matched, isolated_upgrade_rehearsed (all true only after actual checks), rehearsal_candidate_sha (the 40-character commit used for rehearsal; the pending migration digest binds the actual SQL). Never put evidence or backup contents in commits, CI logs or chat; never give CI the decryption key. Coordinate a controlled write freeze and consistent snapshot before migration. The existing production Worker must report maintenance=true and healthy database readiness before pending financial migrations are allowed; keep MAINTENANCE_MODE=true in the candidate configuration. Pause independent bot and external writers as well. Verify the deployed maintenance release before a separate approved reopening with MAINTENANCE_MODE=false and full OAuth/Discord UAT. Do not treat a maintenance deployment as public launch. The backup helper must rehearse every pending migration on the isolated restored copy from the actual external ciphertext and preserve baseline counts, financial totals, attachment hashes and cleaned sessions before generating evidence. This is an owner attestation gate, not automated cryptographic verification of the remote backup or authorization to restore production. No fabricated values, no bypass. Routine schema 15 deployments do not need this new secret.

### Owner-side backup and restore helper
Use a trusted local terminal with authenticated Wrangler access, existing generated production configuration, Python 3.11+, age and the owner's existing age identity. Keep the identity offline/owner-controlled. Mount an external or off-host storage destination; never choose a repository or a public share. Coordinate a write freeze for all writers first. Fetch the intended candidate ref, then run:

```bash
python3 v4/scripts/finance-backup.py --candidate origin/main --identity /secure/owner.agekey --external-dir /mounted/private-backup --confirm-write-freeze
```

### Owner-operated Codespaces alternative

For an owner who cannot use a local terminal, a personally controlled, non-shared Codespace may be used with the dedicated **private** GitHub repository `<authenticated-owner>/nexoraid-private-backup` as off-host ciphertext storage. This is an explicit narrow exception to the local-only/mounted-destination instructions: only age-encrypted release assets may be uploaded to this separate repository, never plaintext, keys, evidence, or backup files in Git commits. Never use a public/internal repository or the website source repository. GitHub Actions must never run this helper. A Codespace is cloud-hosted, not an offline key store; the owner must first securely save and verify the recovery key outside Codespaces, protect their account, and remove the temporary key from the Codespace after use. Do not treat this as an independent-provider disaster recovery copy; retain an additional encrypted copy under the owner's control when possible.

With the existing live maintenance freeze and all writers stopped, run in the reviewed, up-to-date main Codespace:

```bash
bash v4/scripts/codespaces-release.sh
```

The script creates or validates the dedicated private repository, prepares exact production configuration, asks for explicit offline-key and write-freeze confirmations, uploads only ciphertext as a release asset, downloads it again, and uses that downloaded copy for the same checksum, isolated restore, reconciliation, and migration rehearsal. It creates evidence only after all checks pass, requests explicit owner deployment approval, sets the environment secret and dispatches the normal protected maintenance workflow. It does not directly apply migrations, reopen the site, resume writers, or bypass any release gate. If a check fails, do not approve deployment. Review the run and verify schema, SHA, direct checkout policy, Fresh Start inventory, and production UAT before reopening and resuming HYPEBOTX.

The helper compares independently queried source counts, finance totals and SHA-256 for attachment bytes before and after export/restore, verifies an encrypted copy from the destination in a temporary SQLite database, and writes NEXORAID-FINANCE-EVIDENCE.json only after checks pass. The operator must independently ensure the destination is off-host and all writes remain paused; aggregate comparisons do not prove every individual row remained unchanged. Keep earlier evidence files in a private archive; helper refuses to overwrite. It never migrates production, changes Cloudflare settings, or uploads a key or plaintext data; private-release mode uploads only encrypted ciphertext. After owner review, use `gh secret set NEXORAID_FINANCE_BACKUP_EVIDENCE --repo NEXORAID-ID/nexoraid-id.github.io --env cloudflare-v4 < /mounted/private-backup/NEXORAID-FINANCE-EVIDENCE.json`. Every changed pending migration set requires fresh evidence for its exact filenames and contents. Fetch current main, verify inventory, and do not use evidence from a superseded candidate.

## Section C acceptance — 27 Nov 2026 WIB

Catalog PR #59 merged at `ac926e89276d6ecdc7966c36b8827d5c96637b1f`; [real isolated D1 45946803086](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45946803086) reports 23/23 checks, including concurrent last-slot reservation, missing capacity rejection, release on cancellation, scheduled price and immutable warranty. [Browser CI 45946803087](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45946803087) and [security 45946803093](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45946803093) passed.

Production run [45939897706](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/45939897706) observed applied 0001–0015 and pending 0016_rental_capacity_required.sql, 0017_variant_parent_guard.sql, 0018_catalog_policy.sql, with no unknown files. Gate blocked pending owner-approved encrypted backup and restore evidence. Do not bypass. Current inventory and digest must be re-read before the owner runs the helper. No live order or slot allocation is authorized by this document.

Owner acceptance: verify actual remaining independent rental package pools against existing obligations; configure approved warranty per SKU (unknown is not zero days), and confirmed promo dates/eligibility. Game top-up remains informational until approved per-denomination rates are provided. After schema migration, compare live public catalog and Discord /katalog, verify available/unconfigured/sold-out display, exercise isolated authorized test orders and verify immutable snapshots; no real funds or customer data should be fabricated. Do not mark A36–A41 production stable based solely on CI.

## December fresh-start acceptance (owner decision, 1 December 2026 WIB)
The new operational ledger starts on 1 December; November orders, payments, commissions, tickets and history are outside its scope. Do not delete or import legacy data. Preserve identities, role grants, configuration, catalog and real capacity obligations. The existing D1 schema upgrade and backup safeguards remain mandatory even if the business ledger is empty.

After the exact schema is deployed and before accepting the first real December order, keep all writers frozen and run `node v4/scripts/fresh-start-check.mjs` from the trusted authorized terminal using the existing generated production config. It performs only SELECT queries and requires exact applied migration history. It checks all listed operational tables for zero records, excluding configuration and owner-entered opening balances; any nonempty operational table blocks the fresh-start assertion for owner review. It never deletes or moves records. Do not use it as an emptiness requirement for subsequent routine deployments after launch. Test transactions belong in an isolated database and Discord test guild, not this live ledger. QRIS, fee settlement/refund policy, stock quantities, opening balance and all remaining acceptance evidence must be verified separately.

## Owner policy update — 1 December 2026
Verified Discord identity is required for sign-in; guild membership is optional for customer login and both checkout paths. The order and outbox remain durable; customers are invited after checkout and may continue using the website. The bot must verify the real guild member before creating or exposing a ticket. No elevated permissions from an unverified guild lookup. No schema migration required.

### Backup-only before main promotion or schema upgrade

From an Owner-operated authenticated Codespace on the exact reviewed remote candidate, `bash v4/scripts/codespaces-release.sh --backup-only` can now preserve the actual live D1 even when the environment configuration names the prepared Fresh Start target. It resolves the live Worker binding against the provider inventory, rewrites only local generated configuration, verifies the actual binding before and after export/restore, and permits an older exact migration prefix. Keep maintenance and all independent writers frozen; save the private recovery identity outside Codespaces and verify the encrypted external copy. Backup-only evidence intentionally omits migration digest and upgrade attestation; it cannot authorize deployment. The standard deployment flow still requires reviewed main and separate exact pending-migration evidence. No production access, backup, or migration has been performed by this change.

### Candidate Seller backup reconciliation

If any Seller resale candidate tables exist, independent source and restored snapshots now include their counts, principal/commission/payout totals and deterministic per-table row digests (bounded ordered queries). This detects changes to references, decisions and rates even where cash totals agree. Simulated and manual receipt tables together fail closed. Existing schema-27/28 exports without these tables retain their prior snapshot shape. A restored migration may create empty new tables but may not change existing Seller records. No production migration or real backup is represented by these synthetic checks.

### Rehearse an existing verified recovery point offline

`v4/scripts/rehearse-verified-backup.py` accepts the exact backup-only evidence and encrypted external copy, verifies ciphertext hash and source migration prefix/schema contract, compares exact pending SQL bytes against the originally verified backup candidate, restores in private temporary SQLite, rehearses the upgrade and reports aggregate historical obligations. It does not contact Cloudflare, require its token, or authorize migration; source obligations are historical at backup time, not current live reconciliation. Recheck live binding, freeze, current inventory and protected deployment authorization separately. Never publish the evidence file or identity.

## Optional protected automatic backup and migration (Owner opt-in)
The existing manual Codespaces procedure remains unchanged. For a new pending migration, configure in the existing protected `cloudflare-v4` environment: variable `NEXORAID_BACKUP_OWNER_RECIPIENT` (the **public** age recipient derived from the verified offline Owner key), and secret `NEXORAID_BACKUP_REPO_TOKEN` (a fine-grained Owner token restricted to the existing private `jxxzy/nexoraid-private-backup` repository, Contents read/write only). Never enter the private age identity into GitHub. Check the token expiry and the environment rules (required reviewer, main only, no admin bypass).

From Actions → Deploy NEXORAID V4 → Run workflow on main, select automatic_backup and writers_frozen only after verifying the offline recovery key and independently stopping all writers, including HYPEBOTX. Approve the exact protected run once. The runner verifies the live binding and maintenance, generates an ephemeral age identity, exports D1, encrypts to both recipients, uploads/downloads the encrypted copy to the private repository, checks ciphertext and restores/rehearses it against independently queried counts, totals and attachment digests. The same-run evidence is used by the unchanged financial gate, then removed. The ephemeral identity is destroyed; the offline Owner recipient remains able to decrypt the archived backup. The runner handles plaintext transiently, so trust only the reviewed protected workflow. The automated restore proves the ephemeral recipient; Owner must independently verify the offline key. Freeze is Owner-confirmed, not automatically detected. Do not claim writers are stopped from the maintenance flag alone. No production migration is attempted if any check fails. For normal deploys without pending migrations leave automatic_backup unchecked. Do not reuse stale evidence or run simultaneous migrations. Maintenance stays ON until release verification.
