import importlib.util
import pathlib
import unittest
import contextlib
p=pathlib.Path(__file__).resolve().parents[1]/"v4/scripts/fresh-start-target.py"
spec=importlib.util.spec_from_file_location("target",p)
target=importlib.util.module_from_spec(spec)
spec.loader.exec_module(target)
class Tests(unittest.TestCase):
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
if __name__=="__main__":
    unittest.main()
