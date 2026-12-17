#!/usr/bin/env bash
# Owner read-only preflight: no database writes, creation, cutover or deploy.
set -Eeuo pipefail
set +x
umask 077
cd "$(git rev-parse --show-toplevel)"
unset GITHUB_TOKEN GH_TOKEN
[[ ${CODESPACES:-} == true && ${GITHUB_ACTIONS:-} != true ]] || exit 1
REPO="$(gh api repositories/1385964125 --jq .full_name)"
[[ "${REPO,,}" == nexoraid-id/nexoraid-id.github.io || "${REPO,,}" == jxxzy/nexoraid-id.github.io ]] || { echo 'Unexpected release repository'; exit 1; }
git fetch origin main release/final-stable-candidate
[[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/release/final-stable-candidate)" || "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] || exit 1
git diff --quiet && git diff --cached --quiet || exit 1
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
live_target="$(python3 v4/scripts/fresh-start-cutover-gate.py --print-live-target)"
export D1_DATABASE_ID="$(jq -er '.database_id' <<< "$live_target")"
export D1_DATABASE_NAME="$(jq -er '.database_name' <<< "$live_target")"
unset live_target
node v4/scripts/prepare.mjs
python3 v4/scripts/fresh-start-cutover-gate.py --verify-live
set +e
python3 v4/scripts/fresh-start-archive.py
status=$?
set -e
if [[ "$status" == 2 ]]; then
  echo "LIVE OBLIGATIONS REMAIN — SOURCE RETAINED"
elif [[ "$status" != 0 ]]; then
  exit "$status"
fi
python3 - <<'PY'
import importlib.util,json,pathlib,tempfile,sys
spec=importlib.util.spec_from_file_location("target",pathlib.Path("v4/scripts/fresh-start-target.py").resolve())
t=importlib.util.module_from_spec(spec);spec.loader.exec_module(t)
try:
    config=json.loads(t.backup.CONFIG.read_text())
    source=config["d1_databases"][0]
    inventory=json.loads(t.backup.run(t.backup.WRANGLER+["list","--json","--config",str(t.backup.CONFIG)]))
    name="nexoraid-v4-fresh-20261205-47385363389"
    matches=[d for d in inventory if d.get("name")==name]
    if len(matches)!=1:
        raise ValueError("Prepared target missing")
    ident=matches[0].get("uuid") or matches[0].get("id")
    t.verify_target_identity(source["database_id"],ident,name,inventory)
    with tempfile.TemporaryDirectory(prefix="fresh-target-readonly-") as tmp:
        p=pathlib.Path(tmp)/"wrangler.json"
        p.write_text(json.dumps({"name":"nexoraid-fresh-preflight","compatibility_date":"2026-10-01","d1_databases":[{"binding":"DB","database_name":name,"database_id":ident}]}))
        q=lambda sql:t.remote_query(p,name,sql)
        tables=t.names(q)
        expected=set(t.bundle.CONFIG)|t.bundle.TRANSIENT|t.bundle.ORDERS|t.bundle.REVIEW
        if tables!=expected:
            print(json.dumps({"separate_target":True,"target_schema_exact":False,"target_table_count":len(tables),"production_changed":False}))
        else:
            history=[r["name"] for r in q("SELECT name FROM d1_migrations ORDER BY name")]
            migrations=sorted(p.name for p in pathlib.Path("v4/migrations").glob("*.sql"))
            t.schema_guard.verify_replay(q,history)
            counts=t.counts(q,tables)
            print(json.dumps({"separate_target":True,"target_schema":len(history),"target_schema_exact":history==migrations,"target_operational_rows":sum(counts[n] for n in t.bundle.ORDERS|t.bundle.REVIEW|t.bundle.TRANSIENT),"target_integrity_ok":not q("PRAGMA foreign_key_check") and q("PRAGMA quick_check")==[{"quick_check":"ok"}],"production_changed":False}))
    t.backup.verify_live_freeze()
    gate=t.load("fresh-start-cutover-gate")
    if gate.live_binding()!=source["database_id"].lower():
        raise ValueError("Binding changed")
except Exception:
    print("Separate target preflight blocked; no remote writes attempted.",file=sys.stderr)
    sys.exit(1)
PY
# Additional strict configuration parity and source classification check.
python3 v4/scripts/inspect-prepared-fresh.py
echo "READ-ONLY PREFLIGHT COMPLETE — NO DATABASE WRITES"
exit "$status"
