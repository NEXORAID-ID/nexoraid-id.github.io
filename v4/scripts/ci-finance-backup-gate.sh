#!/usr/bin/env bash
# Protected Owner-approved workflow only. No long-lived decryption key in CI.
set -euo pipefail
set +x
umask 077
[[ "${GITHUB_ACTIONS:-}" == true && "${CI:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]] || { echo 'Protected hosted CI required'; exit 1; }
repo="${GITHUB_REPOSITORY:-}"
[[ "${GITHUB_REPOSITORY_ID:-}" == 1385964125 && ( "${repo,,}" == nexoraid-id/nexoraid-id.github.io || "${repo,,}" == jxxzy/nexoraid-id.github.io ) && "${GITHUB_REF:-}" == refs/heads/main && "${GITHUB_EVENT_NAME:-}" == workflow_dispatch ]] || { echo 'Explicit main dispatch required'; exit 1; }
[[ "${NEXORAID_AUTO_BACKUP_APPROVED:-}" == true && "${NEXORAID_WRITERS_FROZEN:-}" == true && "${MAINTENANCE_MODE:-}" == true ]] || { echo 'Owner freeze and offline recovery confirmation required'; exit 1; }
[[ "${GITHUB_SHA:-}" =~ ^[0-9a-f]{40}$ && "$(git rev-parse HEAD)" == "$GITHUB_SHA" ]] || { echo 'Exact reviewed commit required'; exit 1; }
[[ "${NEXORAID_BACKUP_OWNER_RECIPIENT:-}" =~ ^age1[023456789acdefghjklmnpqrstuvwxyz]{58}$ && -n "${NEXORAID_BACKUP_REPO_TOKEN:-}" ]] || { echo 'Configure Owner public recipient and dedicated private backup repository token'; exit 1; }
command -v age >/dev/null
command -v age-keygen >/dev/null
command -v gh >/dev/null
evidence_dir="$(mktemp -d)"
trap 'rm -rf -- "$evidence_dir"' EXIT
# No repository-wide token, owner private identity, public artifact or GITHUB_ENV.
# Remove inherited backup evidence: this mode must generate its own exact evidence.
unset NEXORAID_FINANCE_BACKUP_EVIDENCE
GH_TOKEN="$NEXORAID_BACKUP_REPO_TOKEN" python3 v4/scripts/finance-backup.py --ci-ephemeral --candidate "$GITHUB_SHA" --private-backup-repo jxxzy/nexoraid-private-backup --evidence-dir "$evidence_dir" --confirm-offline-key --confirm-write-freeze
unset NEXORAID_BACKUP_REPO_TOKEN NEXORAID_BACKUP_OWNER_RECIPIENT
NEXORAID_FINANCE_BACKUP_EVIDENCE="$(cat "$evidence_dir/NEXORAID-FINANCE-EVIDENCE.json")" node v4/scripts/financial-migration-gate.mjs
