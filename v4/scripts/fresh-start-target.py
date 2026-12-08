"""Owner-only Fresh Start preparation. Creates no database, changes no live binding,
and never writes to the source. Prepare a separate empty D1 selected by exact name+ID.
The verified source backup remains an archive. Configuration is imported from RAM only.
"""
import argparse
import contextlib
import hashlib
import importlib.util
import json
import os
import pathlib
import re
import sqlite3
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from urllib.request import Request, build_opener, HTTPRedirectHandler

ROOT=pathlib.Path(__file__).resolve().parents[2]
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/"v4/scripts"/(name+".py"))
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod
bundle=load("fresh-start-bundle")
backup=load("finance-backup")
schema_guard=load("schema-guard")
archive=bundle.archive
UUID=re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}",re.I)
TARGET=re.compile(r"nexoraid-v4-fresh-[0-9]{8}(?:-[a-z0-9]{1,12})?")

def canonical(rows):
    return sorted(json.dumps(row,sort_keys=True,ensure_ascii=True,separators=(",",":")) for row in rows)

def row_digest(query,tables):
    payload={t:canonical(query(f'SELECT * FROM "{t}"')) for t in sorted(tables)}
    return hashlib.sha256(json.dumps(payload,sort_keys=True,separators=(",",":")).encode()).hexdigest()

TRIAL_DETAIL=("orders","order_finance","checkout_groups","checkout_items","order_ticket_links","web_ticket_outbox","audit_events")

def config_rows(db,table):
    db.row_factory=sqlite3.Row
    return [dict(row) for row in db.execute(f'SELECT * FROM "{table}"')]

def verify_target_identity(source_id,target_id,target_name,inventory):
    if not UUID.fullmatch(source_id) or not UUID.fullmatch(target_id) or source_id.lower()==target_id.lower() or not TARGET.fullmatch(target_name):
        raise ValueError("Distinct dedicated target required")
    if not isinstance(inventory,list):
        raise ValueError("Invalid provider inventory")
    source=[d for d in inventory if (d.get("uuid") or d.get("id"))==source_id and (d.get("name")=="nexoraid-v4" or TARGET.fullmatch(d.get("name") or ""))]
    target=[d for d in inventory if (d.get("uuid") or d.get("id"))==target_id and d.get("name")==target_name]
    if len(source)!=1 or len(target)!=1:
        raise ValueError("Provider identity mismatch")

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

_query_count=0

def remote_query(config,name,sql,*,opener=None):
    # All callers use internally constructed, single read-only statements.
    # No CLI installation per query, no redirects, and no fallback to a write path.
    if not isinstance(sql,str) or ";" in sql or not (re.match(r"^SELECT\s",sql.lstrip(),re.I) or sql.strip().upper() in ("PRAGMA FOREIGN_KEY_CHECK","PRAGMA QUICK_CHECK")):
        raise ValueError("Only single read-only queries permitted")
    bindings=json.loads(config.read_text()).get("d1_databases",[])
    if len(bindings)!=1 or bindings[0].get("binding")!="DB" or bindings[0].get("database_name")!=name:
        raise ValueError("Exact query target required")
    ident=bindings[0].get("database_id","")
    account=os.environ.get("CLOUDFLARE_ACCOUNT_ID","")
    token=os.environ.get("CLOUDFLARE_API_TOKEN","")
    if not UUID.fullmatch(ident) or not re.fullmatch(r"[a-fA-F0-9]{32}",account) or not token or not (name=="nexoraid-v4" or TARGET.fullmatch(name)):
        raise ValueError("Exact provider identity and credentials required")
    url=f"https://api.cloudflare.com/client/v4/accounts/{account}/d1/database/{ident}/query"
    req=Request(url,data=json.dumps({"sql":sql}).encode(),headers={"Authorization":"Bearer "+token,"Content-Type":"application/json","Accept":"application/json"})
    global _query_count
    _query_count+=1
    # stderr keeps machine-readable JSON stdout clean for all callers.
    print(f"  D1 API read-only query #{_query_count}",file=sys.stderr,flush=True)
    with (opener or build_opener(NoRedirect())).open(req,timeout=30) as response:
        if response.status!=200 or response.geturl()!=url:
            raise ValueError("Provider response unavailable")
        raw=response.read(8388609)
    if len(raw)>8388608:
        raise ValueError("Provider response oversized")
    envelope=json.loads(raw)
    result=envelope.get("result")
    if envelope.get("success") is not True or not isinstance(result,list) or len(result)!=1 or result[0].get("success") is not True or not isinstance(result[0].get("results"),list):
        raise ValueError("Remote inventory unavailable")
    return result[0]["results"]

def names(query):
    return {r["name"] for r in query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT IN ('d1_migrations','_cf_KV','_cf_METADATA')")}

def counts(query,tables):
    output={}
    ordered=sorted(tables)
    for start in range(0,len(ordered),10):
        part=ordered[start:start+10]
        result=query("SELECT "+",".join(f'(SELECT COUNT(*) FROM "{t}") AS "{t}"' for t in part))
        if len(result)!=1 or set(result[0])!=set(part) or any(type(n) is not int or n<0 for n in result[0].values()):
            raise ValueError("Invalid count response")
        output.update(result[0])
    return output

def validate_source(query,source,expected,migrations,confirm_queue,real=False,stale_status=None):
    found=names(query)
    history=[r["name"] for r in query("SELECT name FROM d1_migrations ORDER BY name")]
    if history!=migrations[:len(history)] or len(history)<24:
        raise ValueError("Unexpected live migration history")
    missing=bundle.missing_tables(history)
    if found!=expected-missing:
        raise ValueError("Unclassified live schema")
    schema_guard.verify_replay(query,history)
    source_found=bundle.tables(source)
    for t in bundle.CONFIG:
        if canonical(query(f'SELECT * FROM "{t}"'))!=canonical(config_rows(source,t)):
            raise ValueError("Configuration changed since backup")
    report=counts(query,found-bundle.TRANSIENT)
    if any(report.get(t,0) for t in bundle.SELLER_REVIEW):
        raise ValueError("Seller records require separate preservation and reconciliation")
    if any(report.get(t,0) for t in bundle.CATALOG_REVIEW):
        raise ValueError("Catalog and rental records require separate preservation and reconciliation")
    for t,n in report.items():
        before=bundle.count(source,t) if t in source_found else 0
        if n!=before:
            raise ValueError("Durable count changed since backup")
    for t in ("orders","order_finance","checkout_groups","checkout_items","order_ticket_links","web_ticket_outbox","audit_events"):
        if canonical(query(f'SELECT * FROM "{t}"'))!=canonical(config_rows(source,t)):
            raise ValueError("Trial order or audit record changed since backup")
    archive.require_quiescent(query)
    if real:
        archive.require_ready(query,stale_status=stale_status)
        source.row_factory=sqlite3.Row
        local=lambda q:[dict(r) for r in source.execute(q)]
        if archive.fingerprint(query,report)!=archive.fingerprint(local,report):
            raise ValueError("Durable source differs from verified backup")
    elif any(report.get(t,0) for t in bundle.REVIEW-{"audit_events"}):
        raise ValueError("Financial review required")
    if stale_status is None and query("SELECT COUNT(*) AS n FROM orders WHERE status NOT IN ('completed','cancelled')")!=[{"n":0}]:
        raise ValueError("Active order")
    queue=query("SELECT COUNT(*) AS n FROM web_ticket_outbox WHERE delivered_at IS NULL")
    if len(queue)!=1 or type(queue[0].get("n")) is not int or (queue[0]["n"] and not (confirm_queue or real)):
        raise ValueError("Trial outbox classification required")
    return report

def verify_clean_target(query,expected_db,migrations,*,without_opening=False):
    expected=bundle.tables(expected_db)
    if names(query)!=expected:
        raise ValueError("Target schema differs")
    if [r["name"] for r in query("SELECT name FROM d1_migrations ORDER BY name")]!=migrations:
        raise ValueError("Target migration history differs")
    schema_guard.verify_expected(query,expected_db)
    got=counts(query,expected)
    for t in expected:
        if got[t]!=(0 if without_opening and t=='cash_opening' else bundle.count(expected_db,t)):
            raise ValueError("Target row count differs")
    for t in (bundle.CONFIG if without_opening else (*bundle.CONFIG,"cash_opening")):
        if canonical(query(f'SELECT * FROM "{t}"'))!=canonical(config_rows(expected_db,t)):
            raise ValueError("Target configuration differs")
    return got

def opening_sql(expected_db):
    if bundle.count(expected_db,"cash_opening")!=1:
        raise ValueError("Exactly one reconciled opening required")
    columns=[r[1] for r in expected_db.execute("PRAGMA table_info(cash_opening)")]
    quoted=expected_db.execute("SELECT "+",".join('quote("'+c+'")' for c in columns)+" FROM cash_opening").fetchone()
    return "INSERT INTO cash_opening ("+",".join('"'+c+'"' for c in columns)+") VALUES ("+",".join(quoted)+");\n"

def main():
    p=argparse.ArgumentParser()
    for n in ("backup","evidence","identity","output"):
        p.add_argument("--"+n,type=pathlib.Path,required=True)
    p.add_argument("--target-name",required=True)
    p.add_argument("--target-id",required=True)
    p.add_argument("--archive-approval",type=pathlib.Path)
    for n in ("confirm-all-orders-trial","confirm-audit-trial","confirm-trial-queue","confirm-write-freeze","prepare-target","reuse-prepared"):
        p.add_argument("--"+n,action="store_true")
    p.add_argument("--opening-at",type=int,help="Private retry-stable opening timestamp, only for prepared archive target")
    p.add_argument("--verify-opening",action="store_true",help="Require existing exact opening and emit new evidence; never write target unless separately authorized upgrade")
    p.add_argument("--upgrade-prepared",type=pathlib.Path,help="Explicit target-only upgrade from a verified prepared schema 28–33 using prior private cutover receipt; never rewrite opening")
    a=p.parse_args()
    os.umask(0o077)
    phase="Owner and backup validation"
    try:
        if os.environ.get("CI")=="true" or os.environ.get("GITHUB_ACTIONS")=="true" or not a.confirm_write_freeze:
            raise ValueError("Owner-only freeze required")
        for path in (a.backup,a.evidence,a.identity,a.output):
            if ROOT in path.expanduser().resolve().parents or path.expanduser().resolve()==ROOT:
                raise ValueError("Private paths outside repository required")
        if a.output.exists() or a.identity.stat().st_mode&0o077:
            raise ValueError("Private key and exclusive evidence path required")
        config=json.loads(backup.CONFIG.read_text())
        bindings=config.get("d1_databases",[])
        if config.get("name")!="nexoraid-v4" or config.get("vars",{}).get("PUBLIC_ORIGIN")!="https://nexoraid-v4.nexoraid.workers.dev" or config.get("vars",{}).get("MAINTENANCE_MODE")!="true" or len(bindings)!=1 or bindings[0].get("binding")!="DB" or not (bindings[0].get("database_name")=="nexoraid-v4" or TARGET.fullmatch(bindings[0].get("database_name") or "")):
            raise ValueError("Production source config mismatch")
        source_id=bindings[0]["database_id"]
        source_name=bindings[0]["database_name"]
        evidence=json.loads(a.evidence.read_text())
        digest=hashlib.sha256(a.backup.read_bytes()).hexdigest()
        if evidence.get("database_id")!=source_id or evidence.get("backup_sha256")!=digest or any(evidence.get(k) is not True for k in ("external_encrypted_copy","isolated_restore_verified","independent_totals_matched","attachment_checksums_matched")):
            raise ValueError("Verified source ciphertext required")
        if evidence.get("backup_only") is True:
            if evidence.get("isolated_upgrade_rehearsed") is not False:
                raise ValueError("Invalid backup-only evidence")
            if not evidence.get("pending_migrations") and evidence.get("backup_candidate_sha")!=backup.run(["git","rev-parse","HEAD"]).decode().strip():
                raise ValueError("Current schema backup evidence required")
        elif evidence.get("isolated_upgrade_rehearsed") is not True or evidence.get("rehearsal_candidate_sha")!=backup.run(["git","rev-parse","HEAD"]).decode().strip():
            raise ValueError("Exact current candidate restore rehearsal required")
        age=(datetime.now(timezone.utc)-datetime.fromisoformat(evidence["verified_at"])).total_seconds()
        if not 0<=age<=86400:
            raise ValueError("Backup evidence expired")
        real=a.archive_approval is not None
        approval=None
        if real:
            if a.confirm_all_orders_trial or a.confirm_audit_trial or a.confirm_trial_queue or ROOT in a.archive_approval.resolve().parents or a.archive_approval.stat().st_mode&0o077:
                raise ValueError("Exclusive private archive approval required")
            approval=json.loads(a.archive_approval.read_text())
            archive.approval(approval,digest)
        now=int(datetime.now(timezone.utc).timestamp())
        at=now if a.opening_at is None else a.opening_at
        if a.upgrade_prepared and (not a.verify_opening or not real or a.prepare_target or not a.reuse_prepared or a.opening_at is None or ROOT in a.upgrade_prepared.resolve().parents or a.upgrade_prepared.stat().st_mode&0o077):
            raise ValueError("Private previous cutover receipt and target-only upgrade required")
        if a.verify_opening and (a.prepare_target or not real or not a.reuse_prepared or a.opening_at is None):
            raise ValueError("Read-only opening verification requires exact private opening intent")
        if a.opening_at is not None and (not real or not a.reuse_prepared or not (a.prepare_target or a.verify_opening) or not 0<=now-at<=86400):
            raise ValueError("Valid private opening intent required")
        sql=subprocess.run(["age","-d","-i",str(a.identity),str(a.backup)],check=True,capture_output=True,timeout=120).stdout.decode()
        if evidence.get("backup_only") is True and evidence.get("pending_migrations"):
            # Rerun exact migration rehearsal on this verified ciphertext and
            # current candidate, without treating it as live migration authority.
            rehearsal=load("rehearse-verified-backup")
            rehearsal.rehearse(sql,evidence,digest,backup.run(["git","rev-parse","HEAD"]).decode().strip(),allow_appended_seller=True)
        stale=approval.get("stale_status") if real else None
        config_sql,report=bundle.config_bundle(sql,confirm_trial=a.confirm_all_orders_trial,discard_trial_audit=a.confirm_audit_trial,archive_approval=approval,opening_actor=config["vars"].get("OWNER_DISCORD_ID"),now=at)
        migrations=sorted(p.name for p in (ROOT/"v4/migrations").glob("*.sql"))
        if any(int(n[:4])!=i+1 for i,n in enumerate(migrations)):
            raise ValueError("Invalid migration sequence")
        commit=backup.run(["git","rev-parse","HEAD"]).decode().strip()
        if backup.run(["git","status","--porcelain","--untracked-files=no"]).strip():
            raise ValueError("Tracked candidate changes")
        with contextlib.closing(sqlite3.connect(":memory:")) as source,contextlib.closing(bundle.fixture()) as expected_db:
            source.set_authorizer(lambda action,*_:sqlite3.SQLITE_DENY if action in (sqlite3.SQLITE_ATTACH,sqlite3.SQLITE_DETACH) else sqlite3.SQLITE_OK)
            source.executescript(sql)
            expected_db.executescript(config_sql)
            expected=bundle.tables(expected_db)
            phase="Provider identity and frozen source verification"
            print(phase,flush=True)
            inventory=json.loads(backup.run(backup.WRANGLER+["list","--json","--config",str(backup.CONFIG)]))
            print("Provider inventory retrieved",flush=True)
            verify_target_identity(source_id,a.target_id,a.target_name,inventory)
            print("Separate source and target identity verified",flush=True)
            gate=load("fresh-start-cutover-gate")
            if gate.live_binding()!=source_id.lower():
                raise ValueError("Source is not actual live binding")
            backup.verify_live_freeze()
            print("Live maintenance verified; comparing source against archive",flush=True)
            phase="Read-only source and archive comparison"
            source_query=lambda q:remote_query(backup.CONFIG,source_name,q)
            before=validate_source(source_query,source,expected,migrations,a.confirm_trial_queue,real,stale)
            # Use a distinct temporary config and explicit target name; never use
            # the production config for migration or import.
            with tempfile.TemporaryDirectory(prefix="fresh-target-",dir=backup.CONFIG.parent) as temp:
                target_config=pathlib.Path(temp)/"wrangler.json"
                target_config.write_text(json.dumps({"name":"nexoraid-fresh-preparation","compatibility_date":"2026-10-01","d1_databases":[{"binding":"DB","database_name":a.target_name,"database_id":a.target_id,"migrations_dir":"../../migrations"}]}))
                target_query=lambda q:remote_query(target_config,a.target_name,q)
                opening_already_recorded=False
                if a.reuse_prepared:
                    phase="Verify previously prepared target"
                    print(phase,flush=True)
                    opening_already_recorded=real and (a.prepare_target or a.verify_opening) and a.opening_at is not None and target_query("SELECT COUNT(*) AS n FROM cash_opening")==[{"n":1}]
                    if a.verify_opening and not opening_already_recorded:
                        raise ValueError("Recorded opening required; read-only verification will not create it")
                    # On retry, the existing row must match every expected field,
                    # including the pinned timestamp, reference and actor.
                    if a.upgrade_prepared:
                        phase="Verify existing prepared target and migrate only the exact pending suffix"
                        prior=json.loads(a.upgrade_prepared.read_text())
                        prior_schema=prior.get("schema")
                        if not isinstance(prior_schema,list) or len(prior_schema) not in (28,29,30,31,32,33) or len(prior_schema)>=len(migrations) or prior_schema!=migrations[:len(prior_schema)] or len(migrations)>34 or prior.get("source_id")!=source_id or prior.get("target_id")!=a.target_id or prior.get("target_name")!=a.target_name or prior.get("backup_sha256")!=digest or prior.get("confirmed_archive") is not True or prior.get("confirmed_freeze") is not True or prior.get("prepared") is not True or prior.get("production_changed") is not False:
                            raise ValueError("Original target receipt mismatch")
                        if prior.get("source_counts")!=before or prior.get("source_durable_sha256")!=archive.fingerprint(source_query,before) or prior.get("source_config_sha256")!=row_digest(source_query,bundle.CONFIG) or prior.get("target_opening_sha256")!=row_digest(target_query,["cash_opening"]):
                            raise ValueError("Original target/source records changed")
                        applied=[r["name"] for r in target_query("SELECT name FROM d1_migrations ORDER BY name")]
                        if applied==prior_schema:
                            with contextlib.closing(bundle.fixture(len(prior_schema))) as previous:
                                previous.executescript(config_sql)
                                if verify_clean_target(target_query,previous,prior_schema)!=prior.get("target_counts"):
                                    raise ValueError("Original prepared target changed")
                            if target_query("PRAGMA foreign_key_check") or target_query("PRAGMA quick_check")!=[{"quick_check":"ok"}]:
                                raise ValueError("Original target integrity failed")
                            backup.verify_live_freeze()
                            if gate.live_binding()!=source_id.lower():
                                raise ValueError("Live binding changed")
                            backup.run(backup.WRANGLER+["migrations","apply",a.target_name,"--remote","--config",str(target_config)])
                        elif applied!=migrations:
                            raise ValueError("Unexpected target migration inventory")
                    verify_clean_target(target_query,expected_db,migrations,without_opening=real and not opening_already_recorded)
                    if target_query("PRAGMA foreign_key_check") or target_query("PRAGMA quick_check")!=[{"quick_check":"ok"}]:
                        raise ValueError("Target integrity failed")
                    if not (a.prepare_target or a.verify_opening):
                        print(json.dumps({"verified_source":True,"existing_target_verified":True,"production_changed":False,"prepared":False,"excluded_orders":report["excluded_orders"]}))
                        return 0
                    # Only reconciled opening cash may be written. Never re-import configuration.
                    config_sql=opening_sql(expected_db) if real else ""
                else:
                    phase="Confirm target empty"
                    if names(target_query) or target_query("SELECT COUNT(*) AS n FROM sqlite_master WHERE type IN ('view','trigger')")!=[{"n":0}]:
                        raise ValueError("Target already initialized; do not reuse")
                    if target_query("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='d1_migrations'")!=[{"n":0}]:
                        raise ValueError("Target migration ledger already exists")
                    if not a.prepare_target:
                        print(json.dumps({"verified_source":True,"empty_target":True,"production_changed":False,"prepared":False,"excluded_orders":report["excluded_orders"]}))
                        return 0
                    phase="Initialize dedicated target schema"
                    backup.run(backup.WRANGLER+["migrations","apply",a.target_name,"--remote","--config",str(target_config)])
                    if names(target_query)!=expected or [r["name"] for r in target_query("SELECT name FROM d1_migrations ORDER BY name")]!=migrations or any(counts(target_query,expected).values()):
                        raise ValueError("New target not empty or exact")
                    phase="Import only configuration"
                    # RAM-backed file is exclusive and private; never pass row data
                    # as a command-line argument or write plaintext to persistent disk.
                    if not pathlib.Path("/dev/shm").is_dir():
                        raise ValueError("RAM-backed scratch required")
                    with tempfile.TemporaryDirectory(prefix="nexoraid-config-",dir="/dev/shm") as ram:
                        data=pathlib.Path(ram)/"configuration.sql"
                        data.write_text(config_sql)
                        if config_sql.strip():
                            backup.run(backup.WRANGLER+["execute",a.target_name,"--remote","--config",str(target_config),"--file",str(data)])
                if a.reuse_prepared and real and not opening_already_recorded:
                    if not a.prepare_target or a.verify_opening:
                        raise ValueError("No opening write authorized")
                    phase="Record reconciled opening on isolated target"
                    backup.verify_live_freeze()
                    if gate.live_binding()!=source_id.lower() or target_query("SELECT COUNT(*) AS n FROM cash_opening")!=[{"n":0}]:
                        raise ValueError("Live binding changed or opening already present")
                    print("Writing only reconciled opening to distinct target",flush=True)
                    with tempfile.TemporaryDirectory(prefix="fresh-opening-",dir="/dev/shm") as ram:
                        data=pathlib.Path(ram)/"opening.sql"
                        data.write_text(config_sql)
                        backup.run(backup.WRANGLER+["execute",a.target_name,"--remote","--config",str(target_config),"--file",str(data)])
                phase="Verify target and unchanged source"
                target_counts=verify_clean_target(target_query,expected_db,migrations)
                backup.verify_live_freeze()
                if validate_source(source_query,source,expected,migrations,a.confirm_trial_queue,real,stale)!=before:
                    raise ValueError("Source changed")
                if target_query("PRAGMA foreign_key_check") or target_query("PRAGMA quick_check")!=[{"quick_check":"ok"}]:
                    raise ValueError("Target integrity failed")
                if gate.live_binding()!=source_id.lower():
                    raise ValueError("Source binding changed")
                result={"prepared":True,"production_changed":False,"confirmed_trial":not real,"confirmed_freeze":True,"source_counts":before,"source_config_sha256":row_digest(source_query,bundle.CONFIG),"source_trial_sha256":row_digest(source_query,TRIAL_DETAIL),"source_id":source_id,"source_name":source_name,"target_id":a.target_id,"target_name":a.target_name,"candidate_sha":commit,"backup_sha256":digest,"schema":migrations,"config_sha256":hashlib.sha256(config_sql.encode()).hexdigest(),"target_counts":target_counts,"verified_at":datetime.now(timezone.utc).isoformat()}
                if real:
                    result.update(confirmed_archive=True,source_durable_sha256=archive.fingerprint(source_query,before),target_opening_sha256=row_digest(target_query,["cash_opening"]))
                    if stale is not None:
                        result["stale_status"]=stale
                with a.output.open("x") as f:
                    json.dump(result,f,indent=2)
                print(json.dumps({"prepared":True,"production_changed":False,"opening_recorded":real,"opening_amount":approval["opening_amount"] if real else None,"read_only_reverification":a.verify_opening and not a.upgrade_prepared,"target_schema_upgrade_requested":bool(a.upgrade_prepared),"excluded_orders":report["excluded_orders"],"preserved_config_counts":report["configuration"]}))
    except (OSError,ValueError,TypeError,KeyError,AttributeError,sqlite3.Error,subprocess.SubprocessError):
        print("Fresh Start blocked during "+phase+". Production binding unchanged; if target was partially initialized, do not reuse it.",file=sys.stderr)
        return 1
    return 0
if __name__=="__main__":
    sys.exit(main())
