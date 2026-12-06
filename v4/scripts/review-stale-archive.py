"""Private owner review of the existing verified encrypted archive.
No provider calls, source writes, or authorization. No customer rows on stdout.
"""
import argparse,importlib.util,json,hashlib,os,pathlib,sqlite3,subprocess,sys
ROOT=pathlib.Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location("archive",ROOT/"v4/scripts/fresh-start-archive.py")
archive=importlib.util.module_from_spec(spec);spec.loader.exec_module(archive)
def review(sql,evidence,sha,expected_orders,expected_claims):
    if evidence.get("backup_sha256")!=sha or any(evidence.get(k) is not True for k in ("external_encrypted_copy","isolated_restore_verified","independent_totals_matched","attachment_checksums_matched")):
        raise ValueError("Verified backup required")
    with sqlite3.connect(":memory:") as db:
        db.set_authorizer(lambda action,*_:sqlite3.SQLITE_DENY if action in (sqlite3.SQLITE_ATTACH,sqlite3.SQLITE_DETACH) else sqlite3.SQLITE_OK)
        db.executescript(sql)
        if db.execute("PRAGMA integrity_check").fetchall()!=[("ok",)] or db.execute("PRAGMA foreign_key_check").fetchone():
            raise ValueError("Source integrity")
        db.row_factory=sqlite3.Row
        q=lambda sql:[dict(r) for r in db.execute(sql)]
        manifest=archive.stale_status_manifest(q)
        if (manifest["active_orders"],manifest["payment_claims"])!=(expected_orders,expected_claims):
            raise ValueError("Unexpected stale-status count")
        # Only private local review; no attachment bytes or session tokens.
        orders=q("SELECT * FROM orders WHERE status NOT IN ('completed','cancelled') ORDER BY id")
        claims=q("SELECT * FROM payment_claims ORDER BY order_id")
        finance=q("SELECT f.* FROM order_finance f JOIN orders o ON o.id=f.order_id WHERE o.status NOT IN ('completed','cancelled') ORDER BY f.order_id")
        return {"backup_sha256":sha,"source_retained":True,"orders":orders,"claims":claims,"finance":finance,
                "approval_template":{"backup_sha256":sha,"confirmed_reconciled":False,"confirmed_historical_support":False,
                "confirmed_ticket_archive":False,"confirmed_archive_access":False,"opening_amount":None,"opening_reference":"",
                "stale_status":{**manifest,"confirmed_external_resolution":False}},
                "migration_authorized":False,"production_changed":False}
def main():
    p=argparse.ArgumentParser()
    for k in ("backup","identity","evidence","output"):p.add_argument("--"+k,required=True,type=pathlib.Path)
    p.add_argument("--orders",required=True,type=int);p.add_argument("--claims",required=True,type=int)
    a=p.parse_args();os.umask(0o077)
    try:
        if os.environ.get("CI")=="true" or os.environ.get("GITHUB_ACTIONS")=="true":raise ValueError("Owner only")
        for path in (a.identity,a.output):
            if ROOT in path.resolve().parents:raise ValueError("Private path required")
        if a.identity.stat().st_mode&0o077 or a.output.parent.stat().st_mode&0o077 or a.output.exists():raise ValueError("Private exclusive paths required")
        sha=hashlib.sha256(a.backup.read_bytes()).hexdigest()
        e=json.loads(a.evidence.read_text())
        if e.get("backup_sha256")!=sha:raise ValueError("Backup hash mismatch")
        sql=subprocess.run(["age","-d","-i",str(a.identity),str(a.backup)],check=True,capture_output=True,timeout=120).stdout.decode()
        if hashlib.sha256(a.backup.read_bytes()).hexdigest()!=sha:raise ValueError("Backup changed")
        report=review(sql,e,sha,a.orders,a.claims)
        with a.output.open("x") as f:json.dump(report,f,indent=2);f.write("\n")
        print(json.dumps({"private_review_created":True,"active_orders":len(report["orders"]),"payment_claims":len(report["claims"]),"approval_granted":False,"production_changed":False}))
    except Exception:
        print("Private archive review blocked; no production changes.",file=sys.stderr);return 1
    return 0
if __name__=="__main__":sys.exit(main())
