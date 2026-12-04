import unittest, pathlib, importlib.util, sqlite3
p=pathlib.Path(__file__).resolve().parents[1]/"v4/scripts/fresh-start-archive.py"
spec=importlib.util.spec_from_file_location("archive",p)
archive=importlib.util.module_from_spec(spec)
spec.loader.exec_module(archive)
class ArchiveTests(unittest.TestCase):
    def test_obligations_and_fingerprint(self):
        db=sqlite3.connect(":memory:")
        try:
            db.execute("PRAGMA foreign_keys=ON")
            for p in sorted((p_root/"v4/migrations").glob("*.sql")):
                db.executescript(p.read_text())
            db.row_factory=sqlite3.Row
            query=lambda sql:[dict(r) for r in db.execute(sql)]
            self.assertFalse(any(archive.readiness(query,100).values()))
            db.execute("INSERT INTO users VALUES('o','Owner','customer',1)")
            original=archive.fingerprint(query,{"users":1})
            db.execute("UPDATE users SET display_name='Changed'")
            self.assertNotEqual(original,archive.fingerprint(query,{"users":1}))
            db.execute("INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES('active','o','gta-heist',1,'Rp100000',1,1)")
            self.assertEqual(archive.readiness(query,100)["active_orders"],1)
            with self.assertRaises(ValueError):
                archive.require_ready(query,100)
            db.execute("UPDATE orders SET status='cancelled' WHERE id='active'")
            self.assertFalse(any(archive.readiness(query,100).values()))
        finally:
            db.close()
    def test_approval_requires_external_reconciliation_and_actual_opening(self):
        proof={"backup_sha256":"a"*64,"confirmed_reconciled":True,"confirmed_historical_support":True,"confirmed_ticket_archive":True,"confirmed_archive_access":True,"opening_amount":120000,"opening_reference":"owner-verified"}
        self.assertEqual(archive.approval(proof,"a"*64),(120000,"owner-verified"))
        for patch in ({"opening_amount":-1},{"opening_amount":True},{"confirmed_ticket_archive":False},{"backup_sha256":"b"*64}):
            with self.assertRaises(ValueError):
                archive.approval({**proof,**patch},"a"*64)
p_root=p.parents[2]
if __name__=="__main__":
    unittest.main()
