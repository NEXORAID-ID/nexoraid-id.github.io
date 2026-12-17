#!/usr/bin/env bash
# Owner review + read-only plan for the already prepared D1 target.
# Default read-only; explicit --prepare-opening writes only a reconciled opening on the verified separate target.
# Never writes source, creates resources, changes secrets, deploys or switches binding.
set -Eeuo pipefail
set +x
umask 077
cd "$(git rev-parse --show-toplevel)"
unset GITHUB_TOKEN GH_TOKEN
[[ ${CODESPACES:-} == true && ${GITHUB_ACTIONS:-} != true ]] || { echo "Owner Codespace required."; exit 1; }
REPO="$(gh api repositories/1385964125 --jq .full_name)"
[[ "${REPO,,}" == nexoraid-id/nexoraid-id.github.io || "${REPO,,}" == jxxzy/nexoraid-id.github.io ]] || { echo 'Unexpected release repository'; exit 1; }
BACKUP_REPO=jxxzy/nexoraid-private-backup
STATE="$HOME/.local/state/nexoraid-backup"
EVIDENCE="$STATE/evidence.nLE2XUCX/NEXORAID-BACKUP-EVIDENCE.json"
KEY="$STATE/owner.agekey"
TARGET=nexoraid-v4-fresh-20261205-47385363389
git fetch origin release/final-stable-candidate
[[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/release/final-stable-candidate)" ]] || { echo "Use latest reviewed candidate."; exit 1; }
git diff --quiet && git diff --cached --quiet || exit 1
[[ -f "$EVIDENCE" && -f "$KEY" && "$(gh repo view "$BACKUP_REPO" --json visibility --jq .visibility)" == PRIVATE ]] || exit 1
HASH="$(jq -er '.backup_sha256' "$EVIDENCE")"
[[ "$HASH" =~ ^[a-f0-9]{64}$ ]] || exit 1
PREPARE=false
VERIFY=false
UPGRADE=false
if [[ ${1:-} == --upgrade-prepared ]]; then
  UPGRADE=true
  VERIFY=true
  shift
  [[ $# == 2 && "$1" == --resume ]] || { echo "Existing private archive approval required."; exit 1; }
elif [[ ${1:-} == --verify-opening ]]; then
  VERIFY=true
  shift
  [[ $# == 2 && "$1" == --resume ]] || { echo "Existing private archive approval required."; exit 1; }
elif [[ ${1:-} == --prepare-opening ]]; then
  PREPARE=true
  shift
  [[ $# == 2 && "$1" == --resume ]] || { echo "Existing private archive approval required."; exit 1; }
fi
if [[ $# == 0 ]]; then
  WORK="$(mktemp -d "$STATE/archive-plan.XXXXXXXX")"
  RESUME=false
elif [[ $# == 2 && "$1" == --resume ]]; then
  WORK="$(realpath -e "$2")"
  [[ "$WORK" == "$STATE"/archive-plan.* && -d "$WORK" && ! -L "$WORK/ARCHIVE-APPROVAL.json" && -f "$WORK/ARCHIVE-APPROVAL.json" && "$(stat -c %a "$WORK")" == 700 && "$(stat -c %a "$WORK/ARCHIVE-APPROVAL.json")" == 600 ]] || { echo "Private approved archive plan required."; exit 1; }
  RESUME=true
else
  echo "Usage: codespaces-archive-plan.sh [--prepare-opening|--verify-opening|--upgrade-prepared] [--resume PRIVATE_PLAN_DIRECTORY]"
  exit 1
fi
DOWNLOAD="$(mktemp -d)"
trap 'rm -rf "$DOWNLOAD"' EXIT
FOUND=""
while read -r TAG; do
  [[ "$TAG" =~ ^backup-[0-9]{8}T[0-9]{6}Z-[0-9]+$ ]] || continue
  mkdir -p "$DOWNLOAD/$TAG"
  gh release download "$TAG" --repo "$BACKUP_REPO" --pattern '*.sql.age' --dir "$DOWNLOAD/$TAG" || continue
  for FILE in "$DOWNLOAD/$TAG/"*.sql.age; do
    [[ -f "$FILE" ]] || continue
    if [[ "$(sha256sum "$FILE" | cut -d' ' -f1)" == "$HASH" ]]; then FOUND="$FILE"; break 2; fi
  done
done < <(gh release list --repo "$BACKUP_REPO" --limit 100 --json tagName --jq '.[] | .tagName | select(startswith("backup-"))')
[[ -n "$FOUND" ]] || { echo "Verified encrypted backup not found."; exit 1; }
if [[ "$RESUME" == false ]]; then
python3 v4/scripts/review-stale-archive.py --backup "$FOUND" --evidence "$EVIDENCE" --identity "$KEY" --orders 5 --claims 2 --output "$WORK/PRIVATE-REVIEW.json"
echo "Private review: $WORK/PRIVATE-REVIEW.json"
echo "Open that file privately in the Codespaces editor. Do not paste its contents into chat."
echo "Check the exact 5 orders and 2 claims, external settlement, historical support, ticket archive and access to original archive."
echo "Owner decision: new book cash Rp0, not a statement about historic bank balance."
read -rp "After checking all those items and confirming no other obligations or writers, type ARCHIVE-READY: " answer
[[ "$answer" == ARCHIVE-READY ]] || { echo "No approval recorded. No writes."; exit 0; }
jq -e '.approval_template | .confirmed_reconciled=true | .confirmed_historical_support=true | .confirmed_ticket_archive=true | .confirmed_archive_access=true | .opening_amount=0 | .opening_reference="owner-fresh-opening-zero-20261206" | .stale_status.confirmed_external_resolution=true' "$WORK/PRIVATE-REVIEW.json" > "$WORK/ARCHIVE-APPROVAL.json"
else
  jq -e --arg hash "$HASH" '.backup_sha256==$hash and .confirmed_reconciled==true and .confirmed_historical_support==true and .confirmed_ticket_archive==true and .confirmed_archive_access==true and .opening_amount==0 and .stale_status.confirmed_external_resolution==true and .stale_status.active_orders==5 and .stale_status.payment_claims==2' "$WORK/ARCHIVE-APPROVAL.json" >/dev/null
  echo "Resuming previously confirmed private archive plan; exact live checks still required."
fi
for var in CLOUDFLARE_ACCOUNT_ID D1_DATABASE_ID OWNER_DISCORD_ID DISCORD_CLIENT_ID PUBLIC_ORIGIN MAINTENANCE_MODE; do
  value="$(gh variable get "$var" --env cloudflare-v4 --repo "$REPO")"
  [[ -n "$value" ]] || exit 1
  export "$var=$value"
done
D1_DATABASE_NAME="$(gh variable get D1_DATABASE_NAME --env cloudflare-v4 --repo "$REPO" 2>/dev/null || true)"
export D1_DATABASE_NAME="${D1_DATABASE_NAME:-nexoraid-v4}"
[[ "$PUBLIC_ORIGIN" == https://nexoraid-v4.nexoraid.workers.dev && "$MAINTENANCE_MODE" == true ]] || exit 1
if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  read -rsp "Cloudflare D1 API token: " CLOUDFLARE_API_TOKEN; echo
  export CLOUDFLARE_API_TOKEN
fi
curl -fsS https://api.cloudflare.com/client/v4/user/tokens/verify -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | jq -e '.success == true and .result.status == "active"' >/dev/null
SITE_URL="$PUBLIC_ORIGIN" npm run build
node v4/scripts/prepare.mjs
live="$(python3 v4/scripts/fresh-start-cutover-gate.py --print-live-target)"
export D1_DATABASE_ID="$(jq -er '.database_id' <<< "$live")"
export D1_DATABASE_NAME="$(jq -er '.database_name' <<< "$live")"
unset live
node v4/scripts/prepare.mjs
python3 v4/scripts/fresh-start-cutover-gate.py --verify-live
target_id="$(bash v4/scripts/wrangler-safe.sh d1 list --json --config v4/.generated/wrangler.json | jq -er --arg name "$TARGET" '[.[]|select(.name==$name)|(.uuid//.id)]|if length==1 then .[0] else error("target unavailable") end')"
[[ "$target_id" != "$D1_DATABASE_ID" && "$target_id" =~ ^[a-fA-F0-9-]{36}$ ]] || exit 1
ARGS=(--backup "$FOUND" --identity "$KEY" --evidence "$EVIDENCE" --target-name "$TARGET" --target-id "$target_id" --archive-approval "$WORK/ARCHIVE-APPROVAL.json" --confirm-write-freeze --reuse-prepared)
if [[ "$PREPARE" == true ]]; then
  [[ ! -e "$WORK/CUTOVER-EVIDENCE.json" ]] || { echo "Existing cutover evidence found; do not overwrite."; exit 1; }
  echo "Only the separate prepared target will receive the Owner-approved Rp0 opening. No deployment, binding switch, or source writes."
  read -rp "Confirm frozen writers and target-only opening: type PREPARE-ZERO-OPENING: " answer
  [[ "$answer" == PREPARE-ZERO-OPENING ]] || { echo "No write authorized."; exit 0; }
  # Stable private timestamp lets a failed post-write verification be retried
  # without a second insert or replacing an existing cash record.
  INTENT="$WORK/OPENING-AT"
  if [[ ! -e "$INTENT" ]]; then
    (set -o noclobber; date +%s > "$INTENT")
  fi
  [[ -f "$INTENT" && ! -L "$INTENT" && "$(stat -c %a "$INTENT")" == 600 ]] || exit 1
  at="$(cat "$INTENT")"
  [[ "$at" =~ ^[0-9]{10}$ ]] || exit 1
  python3 v4/scripts/fresh-start-target.py "${ARGS[@]}" --output "$WORK/CUTOVER-EVIDENCE.json" --prepare-target --opening-at "$at"
  echo "ZERO OPENING TARGET VERIFIED — SOURCE RETAINED — NO DEPLOYMENT"
  echo "Private evidence path: $WORK/CUTOVER-EVIDENCE.json"
elif [[ "$VERIFY" == true ]]; then
  INTENT="$WORK/OPENING-AT"
  [[ -f "$INTENT" && ! -L "$INTENT" && "$(stat -c %a "$INTENT")" == 600 && -f "$WORK/CUTOVER-EVIDENCE.json" && ! -L "$WORK/CUTOVER-EVIDENCE.json" && "$(stat -c %a "$WORK/CUTOVER-EVIDENCE.json")" == 600 ]] || { echo "Existing private opening and cutover evidence required."; exit 1; }
  at="$(cat "$INTENT")"
  [[ "$at" =~ ^[0-9]{10}$ ]] || exit 1
  # Preserve original evidence; re-run all source and exact target checks.
  # Candidate SHA changes require a newly generated independent receipt.
  CHECK="$(mktemp -d "$WORK/reverified.XXXXXXXX")"
  EXTRA=()
  if [[ "$UPGRADE" == true ]]; then
    # Select the highest previously verified schema receipt in the same approved
    # plan, not the original schema-28 receipt after a successful later upgrade.
    # The Python gate independently checks exact source/target fingerprints,
    # opening, schema history and the actual live binding before any write.
    latest="$(find v4/migrations -maxdepth 1 -type f -name '*.sql' | wc -l)"
    [[ "$latest" =~ ^[0-9]+$ && "$latest" == 34 ]] || { echo "Unexpected release schema; review required."; exit 1; }
    prior=""; prior_schema=0
    for receipt in "$WORK/CUTOVER-EVIDENCE.json" "$WORK"/reverified.*/CUTOVER-EVIDENCE.json; do
      [[ -f "$receipt" && ! -L "$receipt" && "$(stat -c %a "$receipt")" == 600 && ! -L "$(dirname "$receipt")" && "$(stat -c %a "$(dirname "$receipt")")" == 700 ]] || continue
      n="$(jq -er --arg hash "$HASH" --arg name "$TARGET" --arg id "$target_id" --arg source "$D1_DATABASE_ID" 'select(.backup_sha256==$hash and .target_name==$name and .target_id==$id and .source_id==$source and .confirmed_archive==true and .confirmed_freeze==true and .prepared==true and .production_changed==false) | .schema | select(type=="array") | length' "$receipt" 2>/dev/null)" || continue
      [[ "$n" =~ ^[0-9]+$ ]] && (( n>=28 && n<=latest )) || continue
      if (( n>prior_schema )); then prior="$receipt"; prior_schema="$n"; fi
    done
    [[ -n "$prior" ]] || { echo "No matching private prepared-target receipt; no writes."; exit 1; }
    if (( prior_schema < latest )); then
      echo "Upgrade only the existing non-live prepared target from schema $prior_schema to $latest; preserve exact zero opening and all source data."
      read -rp "Type UPGRADE-PREPARED-$latest: " answer
      [[ "$answer" == "UPGRADE-PREPARED-$latest" ]] || { echo "No write authorized."; exit 0; }
      EXTRA=(--upgrade-prepared "$prior")
    else
      echo "Schema $latest already has a verified receipt; reverify read-only."
    fi
  fi
  python3 v4/scripts/fresh-start-target.py "${ARGS[@]}" --output "$CHECK/CUTOVER-EVIDENCE.json" --verify-opening --opening-at "$at" "${EXTRA[@]}"
  if [[ ${#EXTRA[@]} -gt 0 ]]; then echo "EXISTING TARGET SCHEMA $latest VERIFIED — SOURCE RETAINED — NO DEPLOYMENT"; else echo "EXISTING ZERO OPENING REVERIFIED — NO DATABASE WRITES"; fi
  echo "Private evidence path: $CHECK/CUTOVER-EVIDENCE.json"
else
  python3 v4/scripts/fresh-start-target.py "${ARGS[@]}" --output "$WORK/unused-cutover-evidence.json"
  echo "ARCHIVE PLAN VERIFIED — NO DATABASE WRITES"
  echo "Private approval path: $WORK/ARCHIVE-APPROVAL.json"
fi
