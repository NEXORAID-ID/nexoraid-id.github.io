import importlib.util
import pathlib
import unittest
import contextlib
import json,os,tempfile,io
from unittest.mock import patch
p=pathlib.Path(__file__).resolve().parents[1]/"v4/scripts/fresh-start-target.py"
spec=importlib.util.spec_from_file_location("target",p)
target=importlib.util.module_from_spec(spec)
spec.loader.exec_module(target)
class Tests(unittest.TestCase):
    def test_direct_read_only_query_pins_identity_and_rejects_mutation(self):
        from types import SimpleNamespace
        ident="00000000-0000-4000-8000-000000000001"
        name="nexoraid-v4"
        class Response(io.BytesIO):
            status=200
            def geturl(self):return self.url
        class Opener:
            def __init__(self):self.calls=[]
            def open(self,req,timeout):
                self.calls.append((req.full_url,json.loads(req.data)))
                out=Response(json.dumps({"success":True,"result":[{"success":True,"results":[{"n":1}]}]}).encode())
                out.url=req.full_url
                return out
        opener=Opener()
        with tempfile.TemporaryDirectory() as tmp,patch.dict(os.environ,{"CLOUDFLARE_ACCOUNT_ID":"a"*32,"CLOUDFLARE_API_TOKEN":"fixture"}):
            config=pathlib.Path(tmp)/"config.json"
            config.write_text(json.dumps({"d1_databases":[{"binding":"DB","database_name":name,"database_id":ident}]}))
            self.assertEqual(target.remote_query(config,name,"SELECT 1 AS n",opener=opener),[{"n":1}])
            self.assertEqual(opener.calls,[(f"https://api.cloudflare.com/client/v4/accounts/{'a'*32}/d1/database/{ident}/query",{"sql":"SELECT 1 AS n"})])
            for sql in ("DELETE FROM users","SELECT 1; DELETE FROM users","PRAGMA writable_schema=ON"):
                with self.assertRaises(ValueError):target.remote_query(config,name,sql,opener=opener)
            with self.assertRaises(ValueError):target.remote_query(config,"wrong","SELECT 1",opener=opener)
            self.assertEqual(len(opener.calls),1)
            self.assertEqual(target.remote_query(config,name,"  select\n1 AS n",opener=opener),[{"n":1}])
            self.assertEqual(len(opener.calls),2)
    def test_provider_target_distinct(self):
        s="00000000-0000-4000-8000-000000000001"
        t="00000000-0000-4000-8000-000000000002"
        n="nexoraid-v4-fresh-20261201"
        inventory=[{"uuid":s,"name":"nexoraid-v4"},{"uuid":t,"name":n}]
        target.verify_target_identity(s,t,n,inventory)
        for args in [(s,s,n,inventory),(s,t,"nexoraid-v4",inventory),(s,t,n,inventory[:1])]:
            with self.assertRaises(ValueError):
                target.verify_target_identity(*args)
    def test_repeat_fresh_start_validates_previous_fresh_source(self):
        s="00000000-0000-4000-8000-000000000001"
        t="00000000-0000-4000-8000-000000000002"
        name="nexoraid-v4-fresh-20261204-120000"
        inventory=[{"uuid":s,"name":"nexoraid-v4-fresh-20261201"},{"uuid":t,"name":name}]
        target.verify_target_identity(s,t,name,inventory)
        for invalid in ("unrelated-db","nexoraid-v4-fresh-invalid"):
            with self.assertRaises(ValueError):
                target.verify_target_identity(s,t,name,[{"uuid":s,"name":invalid},inventory[1]])
        with self.assertRaises(ValueError):
            target.verify_target_identity(s,s,inventory[0]["name"],inventory)
    def test_target_configuration_and_operational_emptiness(self):
        with contextlib.closing(target.bundle.fixture()) as db,contextlib.closing(target.bundle.fixture()) as expected:
            migration_names=sorted(p.name for p in (target.ROOT/"v4/migrations").glob("*.sql"))
            db.execute("CREATE TABLE d1_migrations(name TEXT)")
            db.executemany("INSERT INTO d1_migrations VALUES(?)",[(x,) for x in migration_names])
            for x in (db,expected):
                x.execute("INSERT INTO users VALUES('c','fixture','customer',1)")
            db.row_factory=target.sqlite3.Row
            query=lambda sql:[dict(r) for r in db.execute(sql)]
            self.assertEqual(target.verify_clean_target(query,expected,migration_names)["orders"],0)
            db.execute("UPDATE users SET display_name='changed' WHERE id='c'")
            with self.assertRaises(ValueError):
                target.verify_clean_target(query,expected,migration_names)
            db.execute("UPDATE users SET display_name='fixture' WHERE id='c'")
            db.execute("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES('trial','c','gta-heist',1,'Rp100000',1,1)")
            with self.assertRaises(ValueError):
                target.verify_clean_target(query,expected,migration_names)
    def test_reuse_existing_target_with_reconciled_opening(self):
        with contextlib.closing(target.bundle.fixture()) as db,contextlib.closing(target.bundle.fixture()) as expected:
            migrations=sorted(p.name for p in (target.ROOT/"v4/migrations").glob("*.sql"))
            db.execute("CREATE TABLE d1_migrations(name TEXT)")
            db.executemany("INSERT INTO d1_migrations VALUES(?)",[(x,) for x in migrations])
            for x in (db,expected):
                x.execute("INSERT INTO users VALUES('o','Owner','customer',1)")
            expected.execute("INSERT INTO cash_opening VALUES(1,120000,200,'owner''s reconciliation','o',200)")
            db.row_factory=target.sqlite3.Row
            q=lambda sql:[dict(r) for r in db.execute(sql)]
            self.assertEqual(target.verify_clean_target(q,expected,migrations,without_opening=True)["cash_opening"],0)
            db.executescript(target.opening_sql(expected))
            self.assertEqual(target.verify_clean_target(q,expected,migrations)["cash_opening"],1)
            with self.assertRaises(ValueError):
                target.verify_clean_target(q,expected,migrations,without_opening=True)
            # Retry must match the precise existing immutable record, not just its amount.
            with contextlib.closing(target.bundle.fixture()) as other:
                other.execute("INSERT INTO users VALUES('o','Owner','customer',1)")
                other.execute("INSERT INTO cash_opening VALUES(1,120000,201,'owner''s reconciliation','o',201)")
                with self.assertRaises(ValueError):
                    target.verify_clean_target(q,other,migrations)
    def test_read_only_preflight_rejects_dirty_target_and_unclassified_source(self):
        spec=importlib.util.spec_from_file_location("inspect_prepared",target.ROOT/"v4/scripts/inspect-prepared-fresh.py")
        inspector=importlib.util.module_from_spec(spec)
        spec.loader.exec_module(inspector)
        migrations=sorted(p.name for p in (target.ROOT/"v4/migrations").glob("*.sql"))
        with contextlib.closing(target.bundle.fixture()) as source,contextlib.closing(target.bundle.fixture()) as dest:
            for db in (source,dest):
                db.execute("CREATE TABLE d1_migrations(name TEXT)")
                db.executemany("INSERT INTO d1_migrations VALUES(?)",[(n,) for n in migrations])
                db.execute("INSERT INTO users VALUES('c','fixture','customer',1)")
                db.row_factory=target.sqlite3.Row
            def query(db,sql):
                self.assertTrue(sql.lstrip().upper().startswith(("SELECT ","PRAGMA ")))
                return [dict(r) for r in db.execute(sql)]
            sq=lambda sql:query(source,sql)
            dq=lambda sql:query(dest,sql)
            report=inspector.inspect(sq,dq,migrations)
            self.assertTrue(report["structural_parity"])
            self.assertTrue(report["reconciliation_clear"])
            self.assertFalse(report["cutover_authorized"])
            source.execute("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES('old','c','gta-heist',1,'Rp100000',1,1)")
            report=inspector.inspect(sq,dq,migrations)
            self.assertEqual(report["obligations"]["active_orders"],1)
            self.assertFalse(report["reconciliation_clear"])
            self.assertEqual(report["target_operational_records"],0)
            source.execute("CREATE TABLE unclassified_archive(id TEXT)")
            with self.assertRaisesRegex(ValueError,"Unclassified source schema"):
                inspector.inspect(sq,dq,migrations)
            source.execute("DROP TABLE unclassified_archive")
            # A valid migration ledger and identical table names are insufficient.
            dest.execute("CREATE INDEX unexpected_schema_drift ON users(display_name)")
            with self.assertRaisesRegex(ValueError,"Schema contract drift"):
                inspector.inspect(sq,dq,migrations)
            dest.execute("DROP INDEX unexpected_schema_drift")
            source.execute("CREATE INDEX unexpected_source_drift ON users(display_name)")
            with self.assertRaisesRegex(ValueError,"Schema contract drift"):
                inspector.inspect(sq,dq,migrations)
            source.execute("DROP INDEX unexpected_source_drift")
            dest.execute("UPDATE users SET display_name='drift' WHERE id='c'")
            with self.assertRaisesRegex(ValueError,"Configuration parity"):
                inspector.inspect(sq,dq,migrations)
            dest.execute("UPDATE users SET display_name='fixture' WHERE id='c'")
            dest.execute("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES('dirty','c','gta-heist',1,'Rp100000',1,1)")
            with self.assertRaisesRegex(ValueError,"Target not clean"):
                inspector.inspect(sq,dq,migrations)
if __name__=="__main__":
    unittest.main()
