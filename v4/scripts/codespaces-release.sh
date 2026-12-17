#!/usr/bin/env bash
# Owner-operated Codespaces flow; never run in Actions.
set -euo pipefail
set +x
umask 077
backup_only=false
case $# in
  0) ;;
  1) [[ "$1" == --backup-only ]] || { echo 'Usage: codespaces-release.sh [--backup-only]'; exit 1; }; backup_only=true ;;
  *) echo 'Usage: codespaces-release.sh [--backup-only]'; exit 1 ;;
esac
cd "$(git rev-parse --show-toplevel)"
REPO="$(gh api repositories/1385964125 --jq .full_name)"
[[ "${REPO,,}" == nexoraid-id/nexoraid-id.github.io || "${REPO,,}" == jxxzy/nexoraid-id.github.io ]] || { echo 'Unexpected release repository'; exit 1; }
export REPO
unset GITHUB_TOKEN GH_TOKEN
[[ ${CODESPACES:-} == true && ${GITHUB_ACTIONS:-} != true ]] || { echo "Run in your own Codespace."; exit 1; }
for cmd in gh node npm python3 age age-keygen jq curl git; do command -v "$cmd" >/dev/null; done
gh auth status
release_ref=origin/main
git fetch origin main
if [[ "$backup_only" == true ]] && git ls-remote --exit-code --heads origin refs/heads/release/final-stable-candidate >/dev/null 2>&1; then
  git fetch origin refs/heads/release/final-stable-candidate:refs/remotes/origin/release/final-stable-candidate
  if [[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/release/final-stable-candidate)" ]]; then
    release_ref=origin/release/final-stable-candidate
  fi
fi
[[ "$(git rev-parse HEAD)" == "$(git rev-parse "$release_ref")" ]] || { echo "Check out the reviewed main or backup-only candidate."; exit 1; }
candidate_sha="$(git rev-parse HEAD)"
git diff --quiet && git diff --cached --quiet || { echo "Tracked changes present; preserve them before proceeding."; exit 1; }
for var in CLOUDFLARE_ACCOUNT_ID D1_DATABASE_ID OWNER_DISCORD_ID DISCORD_CLIENT_ID PUBLIC_ORIGIN MAINTENANCE_MODE; do
  value="$(gh variable get "$var" --env cloudflare-v4 --repo "$REPO")"
  [[ -n "$value" ]] || { echo "Missing $var"; exit 1; }
  export "$var=$value"
done
[[ "$PUBLIC_ORIGIN" == https://nexoraid-v4.nexoraid.workers.dev && "$MAINTENANCE_MODE" == true ]] || { echo "Production freeze not configured."; exit 1; }
D1_DATABASE_NAME="$(gh variable get D1_DATABASE_NAME --env cloudflare-v4 --repo "$REPO" 2>/dev/null || true)"
export D1_DATABASE_NAME="${D1_DATABASE_NAME:-nexoraid-v4}"
for var in WEB_RANDOM_ASSIGNMENT_EXCLUSIVE AUTO_FIXED_INVOICE_ENABLED DIRECT_CHECKOUT_ENABLED SHARED_CART_ENABLED SELLER_FINANCE_ENABLED; do
  if value="$(gh variable get "$var" --env cloudflare-v4 --repo "$REPO" 2>/dev/null)"; then
    [[ "$value" == true || "$value" == false ]] || exit 1
  elif [[ "$var" == DIRECT_CHECKOUT_ENABLED || "$var" == SHARED_CART_ENABLED || "$var" == SELLER_FINANCE_ENABLED ]]; then value=false
  else value=true
  fi
  export "$var=$value"
done
if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  read -rsp "Cloudflare D1 API token: " CLOUDFLARE_API_TOKEN
  echo
  export CLOUDFLARE_API_TOKEN
fi
curl -fsS https://api.cloudflare.com/client/v4/user/tokens/verify -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | jq -e '.success == true and .result.status == "active"' >/dev/null
health="$(curl -fsS "$PUBLIC_ORIGIN/api/health")"
jq -e '.status=="ok" and .database_ready==true and .maintenance==true' <<< "$health" >/dev/null
# Do not spend time creating a second backup that the schema-37 gate cannot accept.
if [[ "$backup_only" != true && -f v4/migrations/0037_payment_recovery.sql ]] && jq -e '.schema < 37' <<< "$health" >/dev/null; then
  echo 'Pending schema 37: finish web validation, then use the protected Actions workflow with automatic_backup and writers_frozen. No manual backup or dispatch attempted.'
  exit 1
fi
unset health
owner="$(gh api user --jq .login)"
backup_repo="$owner/nexoraid-private-backup"
if ! gh repo view "$backup_repo" --json visibility >/dev/null 2>&1; then
  gh repo create "$backup_repo" --private --add-readme
fi
[[ "$(gh repo view "$backup_repo" --json visibility --jq .visibility)" == PRIVATE ]] || { echo "Backup destination must be PRIVATE."; exit 1; }
state="$HOME/.local/state/nexoraid-backup"
mkdir -p "$state"
chmod 700 "$state"
key="$state/owner.agekey"
if [[ ! -f "$key" ]]; then
  age-keygen -o "$key"
fi
chmod 600 "$key"
age-keygen -y "$key" >/dev/null 2>&1 || { echo "Invalid recovery key. Restore your saved identity before retrying."; exit 1; }
echo "Recovery key: $key"
echo "Open it privately in the Codespaces editor (code \"$key\"). Save and verify a copy in your own offline/password-manager storage. Never share or commit the key."
read -rp "Type KEY-SAVED after verifying the external recovery copy: " answer
[[ "$answer" == KEY-SAVED ]] || exit 1
read -rp "Confirm HYPEBOTX and all other production writers are stopped: type FROZEN: " answer
[[ "$answer" == FROZEN ]] || exit 1
SITE_URL="$PUBLIC_ORIGIN" npm run build
node v4/scripts/prepare.mjs
if [[ "$backup_only" == true ]]; then
  # The environment variables can already point at a prepared Fresh Start DB.
  # Resolve the actual live binding independently, without changing remote settings.
  live_target="$(python3 v4/scripts/fresh-start-cutover-gate.py --print-live-target)"
  export D1_DATABASE_ID="$(jq -er '.database_id' <<< "$live_target")"
  export D1_DATABASE_NAME="$(jq -er '.database_name' <<< "$live_target")"
  unset live_target
  node v4/scripts/prepare.mjs
fi
bash v4/scripts/wrangler-safe.sh d1 migrations list "$D1_DATABASE_NAME" --remote --config v4/.generated/wrangler.json
python3 v4/scripts/fresh-start-cutover-gate.py --verify-live
evidence_dir="$(mktemp -d "$state/evidence.XXXXXXXX")"
if [[ "$backup_only" == true ]]; then
  python3 v4/scripts/finance-backup.py --backup-only --candidate "$candidate_sha" --identity "$key" --private-backup-repo "$backup_repo" --evidence-dir "$evidence_dir" --confirm-offline-key --confirm-write-freeze
  echo "Verified backup stored in https://github.com/$backup_repo/releases"
  echo "Evidence: $evidence_dir/NEXORAID-BACKUP-EVIDENCE.json"
  echo "Backup-only completed. No deployment or migration authorized."
  exit 0
fi
python3 v4/scripts/finance-backup.py --candidate "$candidate_sha" --identity "$key" --private-backup-repo "$backup_repo" --evidence-dir "$evidence_dir" --confirm-offline-key --confirm-write-freeze
echo "Verified backup stored in https://github.com/$backup_repo/releases"
echo "Evidence: $evidence_dir/NEXORAID-FINANCE-EVIDENCE.json"
read -rp "Type DEPLOY to approve the verified backup and dispatch the maintenance release: " answer
[[ "$answer" == DEPLOY ]] || exit 1
git fetch origin main
[[ "$(git rev-parse origin/main)" == "$candidate_sha" ]] || { echo 'Main changed since rehearsal; generate fresh evidence.'; exit 1; }
gh secret set NEXORAID_FINANCE_BACKUP_EVIDENCE --repo "$REPO" --env cloudflare-v4 < "$evidence_dir/NEXORAID-FINANCE-EVIDENCE.json"
gh workflow run cloudflare-v4.yml --ref main --repo "$REPO"
echo "Workflow dispatched, not yet deployed. Keep maintenance and writers frozen until verified."
echo "After checking the externally saved key, remove the temporary Codespaces key yourself; never delete your recovery copy."
