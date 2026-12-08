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
    def test_trial_bundle_cannot_discard_active_ticket_lease(self):
        db=bundle.fixture()
        try:
            db.executescript("INSERT INTO users VALUES('c','fixture','customer',1); INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,status,created_at,updated_at) VALUES('terminal','c','gta-heist',1,'Rp100000','cancelled',1,1); UPDATE web_ticket_outbox SET lease_token='fixture',lease_until=1001 WHERE order_id='terminal';")
            before=db.total_changes
            with self.assertRaisesRegex(ValueError,"Ticket work remains in flight"):
                bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=True,discard_trial_audit=True,now=1000)
            self.assertEqual(db.total_changes,before)
            sql,report=bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=True,discard_trial_audit=True,now=1001)
            self.assertEqual(report["excluded_orders"],1)
            self.assertFalse(report["production_changed"])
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
    def test_reconciled_archive_preserves_opening_cash_and_blocks_active_obligations(self):
        db=bundle.fixture(32)
        approval={"backup_sha256":"a"*64,"opening_amount":120000,"opening_reference":"owner-verified-opening","confirmed_reconciled":True,"confirmed_historical_support":True,"confirmed_ticket_archive":True,"confirmed_archive_access":True}
        try:
            db.executescript("INSERT INTO users VALUES('o','Owner','customer',1); INSERT INTO cash_opening VALUES(1,100000,1,'historic','o',1);")
            sql,report=bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=False,discard_trial_audit=False,archive_approval=approval,opening_actor="o",now=200)
            target=bundle.fixture()
            try:
                target.executescript(sql)
                self.assertEqual(target.execute("SELECT amount FROM cash_opening").fetchone(),(120000,))
                self.assertEqual(bundle.count(target,"orders"),0)
                self.assertEqual(bundle.count(db,"cash_opening"),1)
            finally:
                target.close()
            db.execute("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES('active','o','gta-heist',1,'Rp100000',1,1)")
            with self.assertRaises(ValueError):
                bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=False,discard_trial_audit=False,archive_approval=approval,opening_actor="o",now=200)
            db.row_factory=bundle.sqlite3.Row
            manifest=bundle.archive.stale_status_manifest(lambda q:[dict(r) for r in db.execute(q)],200)
            db.row_factory=None
            stale={**approval,"stale_status":{**manifest,"confirmed_external_resolution":True}}
            sql,report=bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=False,discard_trial_audit=False,archive_approval=stale,opening_actor="o",now=200)
            with bundle.fixture() as target:
                target.executescript(sql)
                self.assertEqual(bundle.count(target,"orders"),0)
                self.assertEqual(target.execute("SELECT amount FROM cash_opening").fetchone(),(120000,))
            self.assertEqual(db.execute("SELECT status FROM orders WHERE id='active'").fetchone(),("requested",))
            db.execute("UPDATE orders SET status='cancelled' WHERE id='active'")
            db.execute("INSERT INTO investor_capital VALUES('capital','Investor',1000,'capital-ref',2,'o')")
            with self.assertRaises(ValueError):
                bundle.config_bundle("\n".join(db.iterdump()),confirm_trial=False,discard_trial_audit=False,archive_approval=approval,opening_actor="o",now=200)
        finally:
            db.close()
    def test_schema28_source_remains_compatible_and_seller_rows_never_silently_discarded(self):
        source=bundle.fixture(28)
        try:
            source.execute("INSERT INTO users VALUES('o','Owner','customer',1)")
            sql,report=bundle.config_bundle("\n".join(source.iterdump()),confirm_trial=True,discard_trial_audit=True)
            with bundle.fixture() as target:
                target.executescript(sql)
                self.assertEqual(bundle.rows(target,"users"),bundle.rows(source,"users"))
                self.assertTrue(all(bundle.count(target,t)==0 for t in bundle.SELLER_REVIEW))
            source.executescript((bundle.ROOT/"migrations"/bundle.SELLER_MIGRATION).read_text())
            source.execute("INSERT INTO seller_rate_versions(service_id,rate_bps,actor_id,reference,created_at) VALUES('optiwindows',500,'o','fixture verified rate',2)")
            with self.assertRaisesRegex(ValueError,"Seller records require"):
                bundle.config_bundle("\n".join(source.iterdump()),confirm_trial=True,discard_trial_audit=True)
        finally:
            source.close()
if __name__=="__main__":
    unittest.main()
