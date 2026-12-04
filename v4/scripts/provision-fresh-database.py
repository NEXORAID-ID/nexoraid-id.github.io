"""Provision an isolated, schema-complete D1 without upgrading the live database.
Only configuration rows are copied; no source mutation, binding switch or reset.
A separate protected cutover is required even when preparation succeeds.
"""
import contextlib
import json
import os
import pathlib
import sys
import tempfile
import importlib.util

ROOT=pathlib.Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location("fresh_target",ROOT/"v4/scripts/fresh-start-target.py")
target=importlib.util.module_from_spec(spec)
spec.loader.exec_module(target)
bundle=target.bundle
backup=target.backup
gate=target.load("fresh-start-cutover-gate")

def copy_configuration(query, db):
    statements=[]
    for table in bundle.CONFIG:
        columns=[r[1] for r in db.execute(f'PRAGMA table_info("{table}")')]
        source_columns=[r["name"] for r in query(f'PRAGMA table_info("{table}")')]
        if columns!=source_columns:
            raise ValueError("Configuration schema mismatch")
        rows=query(f'SELECT * FROM "{table}"')
        names=",".join('"'+c+'"' for c in columns)
        for row in rows:
            if set(row)!=set(columns):
                raise ValueError("Invalid configuration row")
            values=[row[c] for c in columns]
            quoted=db.execute("SELECT "+",".join("quote(?)" for _ in values),values).fetchone()
            statements.append(f'INSERT INTO "{table}" ({names}) VALUES ({",".join(quoted)});')
            db.execute(f'INSERT INTO "{table}" ({names}) VALUES ({",".join("?" for _ in values)})',values)
    bundle.checked(db)
    return "\n".join(statements)+"\n"

def main():
    os.umask(0o077)
    phase="validate frozen production source"
    try:
        name=os.environ["FRESH_TARGET_NAME"]
        source_name=os.environ["D1_DATABASE_NAME"]
        source_id=os.environ["D1_DATABASE_ID"].lower()
        if not target.TARGET.fullmatch(name) or name==source_name or os.environ.get("MAINTENANCE_MODE")!="true":
            raise ValueError("Dedicated target and maintenance required")
        if not target.UUID.fullmatch(source_id) or gate.live_binding()!=source_id:
            raise ValueError("Source binding mismatch")
        backup.verify_live_freeze()
        generated=ROOT/"v4/.generated"
        generated.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="fresh-provision-",dir=generated) as tmp,contextlib.closing(bundle.fixture()) as fixture:
            root=pathlib.Path(tmp)
            def config(path,db_name,db_id):
                path.write_text(json.dumps({"name":"nexoraid-fresh-preparation","compatibility_date":"2026-10-01","d1_databases":[{"binding":"DB","database_name":db_name,"database_id":db_id,"migrations_dir":"../../migrations"}]}))
            source=root/"source.json"
            config(source,source_name,source_id)
            def inventory():
                return json.loads(backup.run(backup.WRANGLER+["list","--json","--config",str(source)]))
            entries=inventory()
            if len([d for d in entries if (d.get("uuid") or d.get("id"))==source_id and d.get("name")==source_name])!=1:
                raise ValueError("Source identity mismatch")
            if any(d.get("name")==name for d in entries):
                raise ValueError("Target already exists; never reuse or overwrite")
            sq=lambda sql:target.remote_query(source,source_name,sql)
            phase="read configuration only"
            before=target.row_digest(sq,bundle.CONFIG)
            config_sql=copy_configuration(sq,fixture)
            fixture.row_factory=None
            expected=set(bundle.CONFIG)|bundle.TRANSIENT|bundle.ORDERS|bundle.REVIEW
            if bundle.tables(fixture)!=expected:
                raise ValueError("Unclassified target schema")
            if target.row_digest(sq,bundle.CONFIG)!=before:
                raise ValueError("Source configuration changed")
            phase="create separate D1"
            backup.run(backup.WRANGLER+["create",name,"--update-config=false","--config",str(source)])
            entries=inventory()
            matches=[d for d in entries if d.get("name")==name]
            if len(matches)!=1:
                raise ValueError("New target unavailable")
            ident=matches[0].get("uuid") or matches[0].get("id")
            target.verify_target_identity(source_id,ident,name,entries)
            dest=root/"target.json"
            config(dest,name,ident)
            dq=lambda sql:target.remote_query(dest,name,sql)
            if target.names(dq) or dq("SELECT COUNT(*) AS n FROM sqlite_master WHERE type IN ('view','trigger') OR name='d1_migrations'")!=[{"n":0}]:
                raise ValueError("New target not empty")
            phase="initialize schema from empty database"
            migrations=sorted(p.name for p in (ROOT/"v4/migrations").glob("*.sql"))
            if len(migrations)<28 or any(int(n[:4])!=i+1 for i,n in enumerate(migrations)):
                raise ValueError("Invalid migration inventory")
            backup.run(backup.WRANGLER+["migrations","apply",name,"--remote","--config",str(dest)])
            if target.names(dq)!=expected or any(target.counts(dq,expected).values()) or [r["name"] for r in dq("SELECT name FROM d1_migrations ORDER BY name")]!=migrations:
                raise ValueError("New target schema not exact and empty")
            phase="copy configuration into isolated target"
            if config_sql.strip():
                with tempfile.TemporaryDirectory(prefix="fresh-config-",dir="/dev/shm") as ram:
                    data=pathlib.Path(ram)/"config.sql"
                    data.write_text(config_sql)
                    backup.run(backup.WRANGLER+["execute",name,"--remote","--config",str(dest),"--file",str(data)])
            phase="verify target and unchanged binding"
            counts=target.verify_clean_target(dq,fixture,migrations)
            if target.row_digest(dq,bundle.CONFIG)!=before or target.row_digest(sq,bundle.CONFIG)!=before:
                raise ValueError("Configuration parity failed")
            if dq("PRAGMA foreign_key_check") or dq("PRAGMA quick_check")!=[{"quick_check":"ok"}]:
                raise ValueError("Target integrity failed")
            backup.verify_live_freeze()
            if gate.live_binding()!=source_id:
                raise ValueError("Source binding changed")
            print(json.dumps({"prepared":True,"target_name":name,"schema":len(migrations),"configuration_rows":{k:counts[k] for k in bundle.CONFIG},"orders":counts["orders"],"production_changed":False,"cutover_authorized":False}))
    except Exception:
        print("Fresh database preparation stopped at: "+phase+". Source never written; no binding switch. Inspect the isolated target before retrying.",file=sys.stderr)
        return 1
    return 0

if __name__=="__main__":
    sys.exit(main())
