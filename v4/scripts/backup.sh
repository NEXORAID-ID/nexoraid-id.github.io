#!/usr/bin/env bash
set -Eeuo pipefail
set +x
umask 077
cd "$(git rev-parse --show-toplevel)"
CONFIG=v4/.generated/wrangler.json
[[ -f "$CONFIG" ]] || { echo 'Missing existing configuration.' >&2; exit 1; }
: "${NEXORAID_BACKUP_AGE_RECIPIENT:?Set trusted age PUBLIC recipient; never supply private key to CI}"
command -v age >/dev/null || { echo 'Install age before backup.' >&2; exit 1; }
# This routine helper backs up the bound database only; the separate cutover
# backup workflow owns any source/target divergence.
D1_DATABASE_NAME="$(node --input-type=module -e 'import fs from "node:fs";import {validateProductionTarget} from "./v4/scripts/deployment-verification.mjs";const c=JSON.parse(fs.readFileSync(process.argv[1]));validateProductionTarget(c);console.log(c.d1_databases[0].database_name)' "$CONFIG")"
python3 v4/scripts/fresh-start-cutover-gate.py --verify-live
dest="${NEXORAID_BACKUP_DIR:-$HOME/.local/share/nexoraid-private-backups}"
mkdir -p "$dest"
dest="$(realpath "$dest")"
root="$(git rev-parse --show-toplevel)"
case "$dest/" in "$root/"*) echo 'Backup destination must be outside repository.' >&2; exit 1;; esac
chmod 700 "$dest"
work="$(mktemp -d)"
file="$dest/$D1_DATABASE_NAME-$(date -u +%Y%m%dT%H%M%SZ)-$$.sql.age"
trap 'rm -rf -- "$work"; rm -f -- "$file.partial"' EXIT
bash v4/scripts/wrangler-safe.sh d1 export "$D1_DATABASE_NAME" --remote --config "$CONFIG" --output "$work/backup.sql"
python3 v4/scripts/fresh-start-cutover-gate.py --verify-live
[[ -s "$work/backup.sql" ]] || { echo 'Backup empty; abort.' >&2; exit 1; }
age -r "$NEXORAID_BACKUP_AGE_RECIPIENT" -o "$file.partial" "$work/backup.sql"
[[ -s "$file.partial" ]] || exit 1
mv "$file.partial" "$file"
chmod 600 "$file"
(cd "$dest"; sha256sum "$(basename "$file")" > "$(basename "$file").sha256")
echo "Encrypted backup saved: $file (off-device copy and isolated restore still required)"
