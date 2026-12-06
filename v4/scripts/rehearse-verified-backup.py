"""Owner-only offline rehearsal of the existing verified ciphertext.
Never contacts Cloudflare, writes live data, or produces migration authorization.
"""
import argparse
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

ROOT=pathlib.Path(__file__).resolve().parents[2]
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/"v4/scripts"/(name+".py"))
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module
backup=load("finance-backup")
restore=backup.restore
archive=load("fresh-start-archive")
schema=load("schema-guard")
SHA=re.compile(r"[0-9a-f]{40}")
HEX=re.compile(r"[0-9a-f]{64}")

def validate_evidence(e,sha):
    if not isinstance(e,dict) or e.get("backup_only") is not True or e.get("isolated_upgrade_rehearsed") is not False:
        raise ValueError("Verified backup-only evidence required")
    if any(e.get(k) is not True for k in ("external_encrypted_copy","isolated_restore_verified","independent_totals_matched","attachment_checksums_matched")):
        raise ValueError("Incomplete backup verification")
    if not HEX.fullmatch(sha) or sha!=e.get("backup_sha256") or not SHA.fullmatch(e.get("backup_candidate_sha","")):
        raise ValueError("Backup identity mismatch")
    if not isinstance(e.get("pending_migrations"),list) or not e["pending_migrations"]:
        raise ValueError("Pending migration inventory required")
    verified=datetime.fromisoformat(e["verified_at"])
    if verified.tzinfo is None or verified>datetime.now(timezone.utc):
        raise ValueError("Invalid backup verification time")
    return e["pending_migrations"]

def read_source(sql):
    with tempfile.TemporaryDirectory(prefix="nexoraid-rehearsal-source-") as tmp:
        with sqlite3.connect(pathlib.Path(tmp)/"source.sqlite") as db:
            db.set_authorizer(lambda action,*_:sqlite3.SQLITE_DENY if action in (sqlite3.SQLITE_ATTACH,sqlite3.SQLITE_DETACH) else sqlite3.SQLITE_OK)
            db.executescript(sql)
            if db.execute("PRAGMA integrity_check").fetchall()!=[("ok",)] or db.execute("PRAGMA foreign_key_check").fetchone():
                raise ValueError("Source integrity failed")
            applied=[r[0] for r in db.execute("SELECT name FROM d1_migrations ORDER BY name")]
            def query(q):
                cursor=db.cursor()
                cursor.row_factory=sqlite3.Row
                try:
                    return [dict(r) for r in cursor.execute(q)]
                finally:
                    cursor.close()
            schema.verify_replay(query,applied)
            return applied,restore.snapshot(db),archive.readiness(query)

def rehearse(sql,evidence,sha,candidate,*,allow_appended_seller=False):
    if not SHA.fullmatch(candidate):
        raise ValueError("Exact candidate SHA required")
    expected_pending=validate_evidence(evidence,sha)
    applied,baseline,obligations=read_source(sql)
    pending,digest=backup.pending_digest(candidate,applied)
    old_pending,old_digest=backup.pending_digest(evidence["backup_candidate_sha"],applied)
    if old_pending!=expected_pending:
        raise ValueError("Pending migration changed since backup")
    appended=allow_appended_seller and pending==old_pending+["0029_seller_finance.sql"]
    if not appended and (pending!=old_pending or digest!=old_digest):
        raise ValueError("Pending migration changed since backup")
    if appended:
        prefix=hashlib.sha256()
        for name in old_pending:
            raw=backup.run(["git","show",candidate+":v4/migrations/"+name])
            prefix.update(name.encode()+b"\0"+raw+b"\0")
        if prefix.hexdigest()!=old_digest:
            raise ValueError("Previously rehearsed migration bytes changed")
    migrations=[]
    actual=hashlib.sha256()
    for name in pending:
        raw=backup.run(["git","show",candidate+":v4/migrations/"+name])
        actual.update(name.encode()+b"\0"+raw+b"\0")
        migrations.append(raw.decode("utf-8"))
    if actual.hexdigest()!=digest:
        raise ValueError("Migration bytes changed")
    restore.verify(sql,baseline,migrations=migrations)
    return {"offline_rehearsal_verified":True,"backup_sha256":sha,"candidate_sha":candidate,
            "pending_migrations":pending,"migration_digest":digest,"source_schema":len(applied),
            "rehearsed_schema":len(applied)+len(pending),"source_obligations_at_backup":obligations,
            "historical_backup_only":True,"current_live_reconciliation":False,
            "migration_authorized":False,"production_changed":False}

def main():
    p=argparse.ArgumentParser()
    for name in ("backup","evidence","identity","output"):
        p.add_argument("--"+name,required=True,type=pathlib.Path)
    p.add_argument("--candidate",required=True)
    a=p.parse_args()
    os.umask(0o077)
    try:
        if os.environ.get("CI")=="true" or os.environ.get("GITHUB_ACTIONS")=="true":
            raise ValueError("Owner terminal only")
        identity=a.identity.resolve(strict=True)
        if not identity.is_file() or ROOT in identity.parents or identity.stat().st_mode&0o077:
            raise ValueError("Private external identity required")
        destination=a.output.resolve()
        if destination.exists() or ROOT in destination.parents or destination.parent.stat().st_mode&0o077:
            raise ValueError("New private output required")
        e=json.loads(a.evidence.read_text())
        with a.backup.open("rb") as f:
            sha=hashlib.file_digest(f,"sha256").hexdigest()
        validate_evidence(e,sha)
        candidate=backup.run(["git","rev-parse","--verify",a.candidate+"^{commit}"]).decode().strip()
        # No plaintext on disk outside the private temporary SQLite directories.
        sql=backup.run(["age","-d","-i",str(identity),str(a.backup.resolve(strict=True))]).decode("utf-8")
        with a.backup.open("rb") as f:
            if hashlib.file_digest(f,"sha256").hexdigest()!=sha:
                raise ValueError("Ciphertext changed during read")
        result=rehearse(sql,e,sha,candidate)
        with destination.open("x") as f:
            json.dump(result,f,indent=2);f.write("\n")
        # Only counts and status, never financial amounts or identifying rows.
        print(json.dumps({k:v for k,v in result.items() if k not in ("backup_sha256","migration_digest")}))
        print("OFFLINE MIGRATION REHEARSAL VERIFIED — NO PRODUCTION CHANGES")
        return 0
    except (OSError,ValueError,KeyError,TypeError,AttributeError,RuntimeError,sqlite3.Error,subprocess.SubprocessError):
        print("Offline rehearsal blocked. Check exact verified backup, private key, and candidate. No production changes.",file=sys.stderr)
        return 1
if __name__=="__main__":
    sys.exit(main())
