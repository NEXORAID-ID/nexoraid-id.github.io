import importlib.util
import pathlib
import unittest
p=pathlib.Path(__file__).resolve().parents[1]/"v4/scripts/fresh-start-bundle.py"
spec=importlib.util.spec_from_file_location("bundle",p)
bundle=importlib.util.module_from_spec(spec)
spec.loader.exec_module(bundle)

class BundleTests(unittest.TestCase):
    def test_config_and_session_exclusion(self):
        db=bundle.fixture()
        try:
            db.executescript("INSERT INTO users(id,display_name,role,created_at) VALUES('c','O''Neil','customer',1); INSERT INTO sessions VALUES('s','c',999999);")
            sql,report=bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=True,discard_trial_audit=True)
            self.assertIn("O''Neil",sql)
            self.assertNotIn("sessions",sql)
            self.assertEqual(report["configuration"]["users"],1)
            self.assertFalse(report["production_changed"])
        finally:
            db.close()
    def test_fail_closed(self):
        db=bundle.fixture()
        try:
            with self.assertRaises(ValueError):
                bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=False,discard_trial_audit=False)
            db.execute("CREATE TABLE unknown_table(id INTEGER)")
            with self.assertRaises(ValueError):
                bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=True,discard_trial_audit=True)
        finally:
            db.close()
    def test_finance_review_not_discarded(self):
        db=bundle.fixture()
        try:
            db.executescript("INSERT INTO users(id,display_name,role,created_at) VALUES('o','Owner','customer',1); INSERT INTO cash_opening VALUES(1,100000,1,'actual','o',1);")
            with self.assertRaises(ValueError):
                bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=True,discard_trial_audit=True)
        finally:
            db.close()
if __name__=="__main__":
    unittest.main()
