"""Read-only binding safety and separately attested Fresh Start cutover.
No writes or deploys. Routine migrations retain their independent backup gate.
"""
import argparse
import json
import os
import pathlib
import re
import sys
import tempfile
from datetime import datetime,timezone
from urllib.request import Request,build_opener,HTTPRedirectHandler
import importlib.util

ROOT=pathlib.Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location("fresh_target",ROOT/"v4/scripts/fresh-start-target.py")
target=importlib.util.module_from_spec(spec)
spec.loader.exec_module(target)
backup=target.backup
bundle=target.bundle
archive=bundle.archive
HEX=re.compile(r"[0-9a-f]{64}")
SHA=re.compile(r"[0-9a-f]{40}")

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def parse_binding(data):
    if not isinstance(data,dict) or data.get("success") is not True or not isinstance(data.get("result"),dict):
        raise ValueError("Worker settings unavailable")
    bindings=data["result"].get("bindings")
    if not isinstance(bindings,list):
        raise ValueError("Bindings unavailable")
    candidates=[b for b in bindings if b.get("name")=="DB" and b.get("type")=="d1"]
    if len(candidates)!=1:
        raise ValueError("Expected one live D1 binding")
    b=candidates[0]
    ids=[b[k] for k in ("database_id","id") if b.get(k)]
    if not ids or any(not isinstance(i,str) or not target.UUID.fullmatch(i) or i.lower()!=ids[0].lower() for i in ids):
        raise ValueError("Ambiguous live binding identity")
    return ids[0].lower()

def live_binding():
    account=os.environ.get("CLOUDFLARE_ACCOUNT_ID","")
    token=os.environ.get("CLOUDFLARE_API_TOKEN","")
    if not re.fullmatch(r"[0-9a-fA-F]{32}",account) or not token:
        raise ValueError("Provider credentials required")
    url=f"https://api.cloudflare.com/client/v4/accounts/{account}/workers/scripts/nexoraid-v4/settings"
    req=Request(url,headers={"Authorization":"Bearer "+token,"Accept":"application/json"})
    with build_opener(NoRedirect()).open(req,timeout=20) as r:
        if r.status!=200 or r.geturl()!=url:
            raise ValueError("Provider response unavailable")
        raw=r.read(262145)
    if len(raw)>262144:
        raise ValueError("Provider response oversized")
    return parse_binding(json.loads(raw))

def decision(config,live_id,evidence,now=None):
    targets=config.get("d1_databases",[])
    if config.get("name")!="nexoraid-v4" or config.get("vars",{}).get("PUBLIC_ORIGIN")!="https://nexoraid-v4.nexoraid.workers.dev" or len(targets)!=1 or targets[0].get("binding")!="DB":
        raise ValueError("Invalid production config")
    binding=targets[0]
    name=binding.get("database_name","")
    ident=binding.get("database_id","")
    if not target.UUID.fullmatch(ident) or not target.UUID.fullmatch(live_id) or not (name=="nexoraid-v4" or target.TARGET.fullmatch(name)):
        raise ValueError("Invalid database identity")
    if ident.lower()==live_id.lower():
        return False
    if not target.TARGET.fullmatch(name) or config["vars"].get("MAINTENANCE_MODE")!="true":
        raise ValueError("Unexpected binding change")
    e=evidence
    if not isinstance(e,dict) or any(e.get(k) is not True for k in ("prepared","confirmed_freeze")) or e.get("production_changed") is not False:
        raise ValueError("Owner cutover evidence required")
    real=e.get("confirmed_archive") is True
    if (e.get("confirmed_trial") is True)==real:
        raise ValueError("Exclusive trial or reconciled archive approval required")
    if "stale_status" in e:
        if not real:
            raise ValueError("Stale status is archive-only")
        archive.validate_stale_status(e["stale_status"])
    if real and any(not HEX.fullmatch(e.get(k,"")) for k in ("source_durable_sha256","target_opening_sha256")):
        raise ValueError("Archive evidence hashes required")
    if e.get("source_id","").lower()!=live_id.lower() or e.get("target_id","").lower()!=ident.lower() or e.get("target_name")!=name or e.get("candidate_sha")!=config["vars"].get("RELEASE_SHA"):
        raise ValueError("Cutover identity or SHA mismatch")
    if not SHA.fullmatch(e.get("candidate_sha","")) or any(not HEX.fullmatch(e.get(k,"")) for k in ("backup_sha256","source_config_sha256","source_trial_sha256")):
        raise ValueError("Cutover hashes invalid")
    when=datetime.fromisoformat(e["verified_at"])
    age=((now or datetime.now(timezone.utc))-when).total_seconds()
    if not 0<=age<=86400:
        raise ValueError("Cutover evidence expired")
    return True

def compare(source_q,dest_q,e,migrations,expected):
    source_names=target.names(source_q)
    history=[r["name"] for r in source_q("SELECT name FROM d1_migrations ORDER BY name")]
    if history!=migrations[:len(history)] or len(history)<24:
        raise ValueError("Source migration mismatch")
    missing=bundle.missing_tables(history)
    if source_names!=expected-missing or target.names(dest_q)!=expected:
        raise ValueError("Schema classification mismatch")
    if [r["name"] for r in dest_q("SELECT name FROM d1_migrations ORDER BY name")]!=migrations or e.get("schema")!=migrations:
        raise ValueError("Target migration mismatch")
    target.schema_guard.verify_replay(source_q,history)
    target.schema_guard.verify_replay(dest_q,migrations)
    sc=target.counts(source_q,source_names-bundle.TRANSIENT)
    dc=target.counts(dest_q,expected)
    if any(sc.get(t,0) for t in bundle.SELLER_REVIEW):
        raise ValueError("Seller records require separate preservation and reconciliation")
    if any(sc.get(t,0) for t in bundle.CATALOG_REVIEW):
        raise ValueError("Catalog and rental records require separate preservation and reconciliation")
    real=e.get("confirmed_archive") is True
    allowed=set(bundle.CONFIG)|({"cash_opening"} if real else set())
    if sc!=e.get("source_counts") or dc!=e.get("target_counts") or any(dc[t] for t in expected-allowed):
        raise ValueError("Cutover row count mismatch")
    archive.require_quiescent(source_q)
    if real:
        archive.require_ready(source_q,stale_status=e.get("stale_status"))
        if dc["cash_opening"]!=1 or target.row_digest(dest_q,["cash_opening"])!=e.get("target_opening_sha256") or archive.fingerprint(source_q,sc)!=e.get("source_durable_sha256"):
            raise ValueError("Historical source or opening cash changed")
    elif any(sc.get(t,0) for t in bundle.REVIEW-{"audit_events"}):
        raise ValueError("Financial review required")
    if e.get("stale_status") is None and source_q("SELECT COUNT(*) AS n FROM orders WHERE status NOT IN ('completed','cancelled')")!=[{"n":0}]:
        raise ValueError("Active orders")
    config_hash=target.row_digest(source_q,bundle.CONFIG)
    if config_hash!=e.get("source_config_sha256") or target.row_digest(dest_q,bundle.CONFIG)!=config_hash or target.row_digest(source_q,target.TRIAL_DETAIL)!=e.get("source_trial_sha256"):
        raise ValueError("Source or target records changed")
    if dest_q("PRAGMA foreign_key_check") or dest_q("PRAGMA quick_check")!=[{"quick_check":"ok"}]:
        raise ValueError("Target integrity failed")

def verify_config_identity(config,inventory):
    b=config["d1_databases"][0]
    matches=[d for d in inventory if (d.get("uuid") or d.get("id"))==b["database_id"] and d.get("name")==b["database_name"]]
    if len(matches)!=1:
        raise ValueError("Configured provider name/ID mismatch")

def resolve_live_target(live_id,inventory):
    if not isinstance(live_id,str) or not target.UUID.fullmatch(live_id) or not isinstance(inventory,list) or any(not isinstance(d,dict) for d in inventory):
        raise ValueError("Invalid live database inventory")
    matches=[d for d in inventory if str(d.get("uuid") or d.get("id") or "").lower()==live_id.lower()]
    if len(matches)!=1:
        raise ValueError("Live database missing or ambiguous")
    item=matches[0]
    name=item.get("name")
    if not isinstance(name,str) or not (name=="nexoraid-v4" or target.TARGET.fullmatch(name)):
        raise ValueError("Unrecognized live database name")
    if sum(d.get("name")==name for d in inventory)!=1:
        raise ValueError("Live database name ambiguous")
    return {"database_id":live_id.lower(),"database_name":name}

def main():
    p=argparse.ArgumentParser()
    mode=p.add_mutually_exclusive_group()
    mode.add_argument("--verify-live",action="store_true")
    mode.add_argument("--print-live-target",action="store_true",help="Machine-readable actual source identity; capture privately, never log")
    a=p.parse_args()
    try:
        config=json.loads(backup.CONFIG.read_text())
        live_id=live_binding()
        inventory=json.loads(backup.run(backup.WRANGLER+["list","--json","--config",str(backup.CONFIG)]))
        if a.print_live_target:
            backup.validate_target(config)
            backup.verify_live_freeze()
            resolved=resolve_live_target(live_id,inventory)
            if live_binding()!=live_id:
                raise ValueError("Live binding changed during inventory")
            print(json.dumps(resolved))
            return 0
        verify_config_identity(config,inventory)
        ident=config["d1_databases"][0]["database_id"]
        if a.verify_live:
            if decision(config,live_id,None):
                raise ValueError("Live binding mismatch")
            print("Actual live D1 binding verified.")
            return 0
        evidence=json.loads(os.environ.get("NEXORAID_FRESH_START_EVIDENCE") or "null")
        if not decision(config,live_id,evidence):
            print("Existing live D1 binding unchanged.")
            return 0
        backup.verify_live_freeze()
        binding=config["d1_databases"][0]
        target.verify_target_identity(live_id,ident,binding["database_name"],inventory)
        source_name=next(d["name"] for d in inventory if (d.get("uuid") or d.get("id"))==live_id)
        if evidence.get("source_name", "nexoraid-v4")!=source_name:
            raise ValueError("Source provider identity changed")
        migrations=sorted(p.name for p in (ROOT/"v4/migrations").glob("*.sql"))
        expected=set(bundle.CONFIG)|bundle.TRANSIENT|bundle.ORDERS|bundle.REVIEW
        with tempfile.TemporaryDirectory(prefix="fresh-source-readonly-") as tmp:
            path=pathlib.Path(tmp)/"wrangler.json"
            path.write_text(json.dumps({"name":"nexoraid-fresh-source-readonly","compatibility_date":"2026-10-01","d1_databases":[{"binding":"DB","database_name":source_name,"database_id":live_id}]}))
            sq=lambda sql:target.remote_query(path,source_name,sql)
            dq=lambda sql:target.remote_query(backup.CONFIG,binding["database_name"],sql)
            compare(sq,dq,evidence,migrations,expected)
        backup.verify_live_freeze()
        if live_binding()!=live_id:
            raise ValueError("Live binding changed during preflight")
        print("Owner-approved separate Fresh Start target verified; source retained. No writes attempted.")
    except Exception:
        # Do not log API errors, row values, IDs, secrets or evidence.
        print("Fresh Start binding gate blocked. Verify exact live binding, approved evidence and target; no database writes attempted.",file=sys.stderr)
        return 1
    return 0
if __name__=="__main__":
    sys.exit(main())
