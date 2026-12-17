#!/usr/bin/env bash
# Owner-operated, explicit two-stage Fresh Start. No existing DB or Discord deletion.
set -Eeuo pipefail
set +x
umask 077
cd "$(git rev-parse --show-toplevel)"
REPO="$(gh api repositories/1385964125 --jq .full_name)"
[[ "${REPO,,}" == nexoraid-id/nexoraid-id.github.io || "${REPO,,}" == jxxzy/nexoraid-id.github.io ]] || { echo 'Unexpected release repository'; exit 1; }
unset GITHUB_TOKEN GH_TOKEN
[[ ${CODESPACES:-} == true && ${GITHUB_ACTIONS:-} != true ]] || { echo "Use your own Codespace."; exit 1; }
for cmd in gh node npm python3 age age-keygen jq curl git; do command -v "$cmd" >/dev/null; done
gh auth status
git fetch origin main
[[ "$(git branch --show-current)" == main && "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] || { echo "Use the reviewed current main."; exit 1; }
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || { echo "Preserve local tracked changes first."; exit 1; }
release="$(git rev-parse HEAD)"
for var in CLOUDFLARE_ACCOUNT_ID D1_DATABASE_ID OWNER_DISCORD_ID DISCORD_CLIENT_ID PUBLIC_ORIGIN MAINTENANCE_MODE; do
  value="$(gh variable get "$var" --env cloudflare-v4 --repo "$REPO")"
  [[ -n "$value" ]] || { echo "Missing $var"; exit 1; }
  export "$var=$value"
done
D1_DATABASE_NAME="$(gh variable get D1_DATABASE_NAME --env cloudflare-v4 --repo "$REPO" 2>/dev/null || true)"
export D1_DATABASE_NAME="${D1_DATABASE_NAME:-nexoraid-v4}"
[[ "$D1_DATABASE_NAME" =~ ^nexoraid-v4(-fresh-[0-9]{8}(-[a-z0-9]{1,12})?)?$ && "$PUBLIC_ORIGIN" == https://nexoraid-v4.nexoraid.workers.dev && "$MAINTENANCE_MODE" == true ]] || { echo "Expected recognized production source and maintenance."; exit 1; }
if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  read -rsp "Cloudflare D1 API token: " CLOUDFLARE_API_TOKEN; echo
  export CLOUDFLARE_API_TOKEN
fi
curl -fsS https://api.cloudflare.com/client/v4/user/tokens/verify -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | jq -e '.success == true and .result.status == "active"' >/dev/null
curl -fsS "$PUBLIC_ORIGIN/api/health" | jq -e '.status=="ok" and .database_ready==true and .maintenance==true' >/dev/null
owner="$(gh api user --jq .login)"
backup_repo="$owner/nexoraid-private-backup"
[[ "$(gh repo view "$backup_repo" --json visibility --jq .visibility)" == PRIVATE ]] || exit 1
state="$HOME/.local/state/nexoraid-backup"
mkdir -p "$state"; chmod 700 "$state"
key="$state/owner.agekey"
[[ -f "$key" ]] || { echo "Restore the previously saved age recovery identity to $key, never generate a replacement."; exit 1; }
chmod 600 "$key"; age-keygen -y "$key" >/dev/null 2>&1
read -rp "Verified backup release tag: " tag
[[ "$tag" =~ ^backup-[0-9]{8}T[0-9]{6}Z-[0-9]+$ ]] || exit 1
read -rp "Existing private evidence JSON absolute path: " evidence
[[ "$evidence" == /* && -f "$evidence" ]] || exit 1
read -rp "Have you saved and checked the recovery key outside Codespaces? Type KEY-SAVED: " answer
[[ "$answer" == KEY-SAVED ]] || exit 1
read -rp "Confirm all writers stopped and maintenance remains enabled. Type FROZEN: " answer
[[ "$answer" == FROZEN ]] || exit 1
read -rp "Classify frozen source: TRIAL-ONLY (only verified tests) or ARCHIVE-RECONCILED (real transactions resolved and archived): " mode
[[ "$mode" == TRIAL-ONLY || "$mode" == ARCHIVE-RECONCILED ]] || exit 1
work="$(mktemp -d "$state/fresh-start.XXXXXXXX")"
gh release download "$tag" --repo "$backup_repo" --pattern '*.sql.age' --dir "$work"
shopt -s nullglob
assets=("$work"/*.sql.age)
[[ ${#assets[@]} -eq 1 ]] || { echo "Expected exactly one encrypted asset."; exit 1; }
expected="$(jq -er '.backup_sha256' "$evidence")"
actual="$(sha256sum "${assets[0]}" | cut -d' ' -f1)"
[[ "$actual" == "$expected" ]] || { echo "Backup hash mismatch."; exit 1; }
classify=(--confirm-all-orders-trial --confirm-audit-trial --confirm-trial-queue)
if [[ "$mode" == ARCHIVE-RECONCILED ]]; then
  read -rp "Confirm all real obligations settled, actual cash reconciled, old archive accessible, historical warranties/support honored and ticket archives verified. Type ARCHIVE-READY: " answer
  [[ "$answer" == ARCHIVE-READY ]] || exit 1
  read -rp "Verified actual opening business cash (rupiah, digits): " opening
  [[ "$opening" =~ ^(0|[1-9][0-9]{0,11})$ ]] || exit 1
  read -rp "Non-secret reconciliation reference (4-80 characters, no bank/account details): " opening_ref
  jq -n --arg backup "$expected" --argjson amount "$opening" --arg ref "$opening_ref" '{backup_sha256:$backup,opening_amount:$amount,opening_reference:$ref,confirmed_reconciled:true,confirmed_historical_support:true,confirmed_ticket_archive:true,confirmed_archive_access:true}' > "$work/archive-approval.json"
  classify=(--archive-approval "$work/archive-approval.json")
fi
target_name="${FRESH_TARGET_NAME:-nexoraid-v4-fresh-20261205-47385363389}"
[[ "$target_name" =~ ^nexoraid-v4-fresh-[0-9]{8}(-[a-z0-9]{1,12})?$ && "$target_name" != "$D1_DATABASE_NAME" ]] || { echo "Choose a separate target database."; exit 1; }
echo "Selected separate Fresh Start target: $target_name"
wr() { bash v4/scripts/wrangler-safe.sh "$@"; }
get_target() {
  wr d1 list --json | jq -er --arg name "$target_name" '[.[]|select(.name==$name)|(.uuid//.id)]|if length==0 then "" elif length==1 then .[0] else error("ambiguous target") end'
}
target_id="$(get_target)"
if [[ -z "$target_id" ]]; then
  echo "Existing prepared target not found; no database created."
  exit 1
fi
[[ "$target_id" =~ ^[a-fA-F0-9-]{36}$ && "$target_id" != "$D1_DATABASE_ID" ]] || exit 1
SITE_URL="$PUBLIC_ORIGIN" npm run build
node v4/scripts/prepare.mjs
python3 v4/scripts/fresh-start-cutover-gate.py --verify-live
args=(--backup "${assets[0]}" --evidence "$evidence" --identity "$key" --output "$work/fresh-start-evidence.json" --target-name "$target_name" --target-id "$target_id" "${classify[@]}" --confirm-write-freeze --reuse-prepared)
python3 v4/scripts/fresh-start-target.py "${args[@]}"
read -rp "Verify and authorize ONLY the existing prepared database? Type PREPARE-TARGET: " answer
[[ "$answer" == PREPARE-TARGET ]] || exit 1
python3 v4/scripts/fresh-start-target.py "${args[@]}" --prepare-target
echo "Fresh Start target prepared. Original D1 and Discord unchanged."
echo "Private cutover evidence: $work/fresh-start-evidence.json"
read -rp "Approve protected binding switch (maintenance stays on)? Type CUTOVER: " answer
[[ "$answer" == CUTOVER ]] || exit 0
git fetch origin main
[[ "$(git rev-parse origin/main)" == "$release" ]] || { echo "Release changed; do not switch binding."; exit 1; }
active="$(gh run list --repo "$REPO" --workflow cloudflare-v4.yml --branch main --limit 20 --json status --jq '[.[]|select(.status!="completed")]|length')"
[[ "$active" == 0 ]] || { echo "Another deployment is active. Binding unchanged."; exit 1; }
[[ "$(gh variable get MAINTENANCE_MODE --env cloudflare-v4 --repo "$REPO")" == true && "$(gh variable get D1_DATABASE_ID --env cloudflare-v4 --repo "$REPO")" == "$D1_DATABASE_ID" ]] || exit 1
gh secret set NEXORAID_FRESH_START_EVIDENCE --repo "$REPO" --env cloudflare-v4 < "$work/fresh-start-evidence.json"
# Set ID before name so any interrupted intermediate deploy is rejected by binding gate.
gh variable set D1_DATABASE_ID --repo "$REPO" --env cloudflare-v4 --body "$target_id"
gh variable set D1_DATABASE_NAME --repo "$REPO" --env cloudflare-v4 --body "$target_name"
for var in DIRECT_CHECKOUT_ENABLED SHARED_CART_ENABLED WEB_RANDOM_ASSIGNMENT_EXCLUSIVE AUTO_FIXED_INVOICE_ENABLED; do
  gh variable set "$var" --repo "$REPO" --env cloudflare-v4 --body true
done
gh workflow run cloudflare-v4.yml --ref main --repo "$REPO"
echo "Cutover deployment requested, not yet verified. Do not reopen or resume writers."
