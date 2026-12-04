import contextlib
import importlib.util
import pathlib
import unittest

p=pathlib.Path(__file__).resolve().parents[1]/"v4/scripts/provision-fresh-database.py"
spec=importlib.util.spec_from_file_location("provision",p)
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
class ConfigurationOnly(unittest.TestCase):
    def test_copy_excludes_active_orders_and_sessions(self):
        with contextlib.closing(mod.bundle.fixture()) as source, contextlib.closing(mod.bundle.fixture()) as dest:
            source.executescript("INSERT INTO users(id,display_name,role,created_at) VALUES('c','O''Neil','customer',1); INSERT INTO sessions VALUES('s','c',999999); INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES('active','c','gta-heist',1,'Rp100000',1,1)")
            import sqlite3
            source.row_factory=sqlite3.Row
            sql=mod.copy_configuration(lambda q:[dict(r) for r in source.execute(q)],dest)
            self.assertIn("O''Neil",sql)
            self.assertEqual(mod.bundle.count(dest,"users"),1)
            self.assertEqual(mod.bundle.count(dest,"orders"),0)
            self.assertEqual(mod.bundle.count(dest,"sessions"),0)
            self.assertEqual(mod.bundle.count(source,"orders"),1)
            self.assertNotIn("INSERT INTO \"orders\"",sql)
    def test_wrong_source_schema_rejected(self):
        with contextlib.closing(mod.bundle.fixture()) as dest:
            with self.assertRaises(ValueError):
                mod.copy_configuration(lambda q:[],dest)
if __name__=="__main__":
    unittest.main()
