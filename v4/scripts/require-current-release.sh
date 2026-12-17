#!/usr/bin/env bash
# Refuse an obsolete approved workflow before any backup or production mutation.
set -euo pipefail
repo="${GITHUB_REPOSITORY:-}"
[[ "${GITHUB_REPOSITORY_ID:-}" == 1385964125 && ( "${repo,,}" == nexoraid-id/nexoraid-id.github.io || "${repo,,}" == jxxzy/nexoraid-id.github.io ) && "${GITHUB_REF:-}" == refs/heads/main && "${GITHUB_SHA:-}" =~ ^[a-f0-9]{40}$ ]] || { echo 'Expected exact main release context'; exit 1; }
[[ "$(git rev-parse HEAD)" == "$GITHUB_SHA" ]] || { echo 'Checked-out release does not match workflow SHA'; exit 1; }
current="$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/main" --jq '.object.sha' 2>/dev/null)" || { echo 'Cannot verify current main; release blocked'; exit 1; }
[[ "$current" == "$GITHUB_SHA" ]] || { echo 'Release superseded by newer main; cancel obsolete run and review current candidate'; exit 1; }
echo 'Exact current main release confirmed'
