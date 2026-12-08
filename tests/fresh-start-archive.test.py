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
    def test_quiescence_blocks_leases_and_unresolved_commands_without_writes(self):
        db=sqlite3.connect(":memory:")
        try:
            db.execute("PRAGMA foreign_keys=ON")
            for migration in sorted((p_root/"v4/migrations").glob("*.sql")):
                db.executescript(migration.read_text())
            db.executescript("INSERT INTO users VALUES('o','Owner','customer',1); INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,status,created_at,updated_at) VALUES('terminal','o','gta-heist',1,'Rp100000','cancelled',1,1);")
            db.row_factory=sqlite3.Row
            query=lambda sql:[dict(r) for r in db.execute(sql)]
            self.assertFalse(any(archive.quiescence(query,1000).values()))
            db.execute("UPDATE web_ticket_outbox SET lease_token='fixture',lease_until=1001 WHERE order_id='terminal'")
            before=db.total_changes
            self.assertEqual(archive.readiness(query,1000)["active_delivery_leases"],1)
            with self.assertRaisesRegex(ValueError,"Ticket work remains in flight"):
                archive.require_quiescent(query,1000)
            self.assertEqual(db.total_changes,before)
            self.assertEqual(archive.quiescence(query,1001)["active_delivery_leases"],0)
            db.execute("UPDATE web_ticket_outbox SET lease_token=NULL,lease_until=NULL WHERE order_id='terminal'")
            cur=db.execute("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES('o','ticket:owner-command:request:close:123456789012345678:open','terminal',900)")
            command=str(cur.lastrowid)
            self.assertEqual(archive.quiescence(query,1000)["pending_owner_commands"],1)
            self.assertEqual(archive.quiescence(query,1200)["pending_owner_commands"],0)
            db.execute("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES('system:ticket-owner-command','ticket:owner-command:claimed',?,950)",(command,))
            self.assertEqual(archive.quiescence(query,2000)["pending_owner_commands"],1)
            with self.assertRaisesRegex(ValueError,"Ticket work remains in flight"):
                archive.require_quiescent(query,2000)
            db.execute("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES('system:ticket-owner-command','ticket:owner-command:done',?,2001)",(command,))
            self.assertFalse(any(archive.require_quiescent(query,2002).values()))
            db.execute("INSERT INTO ticket_closure_fences(closure_id,customer_id,guild_id,channel_id,ticket_id,started_at) VALUES('f','o','g','ch','t',2002)")
            self.assertEqual(archive.quiescence(query,2003)["pending_closures"],1)
            with self.assertRaisesRegex(ValueError,"Ticket work remains in flight"):
                archive.require_quiescent(query,2003)
        finally:
            db.close()
    def test_explicit_stale_status_matches_exact_rows_and_never_waives_other_obligations(self):
        with sqlite3.connect(":memory:") as db:
            migrations=sorted((p_root/"v4/migrations").glob("*.sql"))
            for p in migrations:
                if p.name >= "0033": break
                db.executescript(p.read_text())
            db.executescript("INSERT INTO users VALUES('o','Owner','customer',1); INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,created_at,updated_at) VALUES('active','o','gta-heist',1,'Rp100000',1,1);")
            db.row_factory=sqlite3.Row
            q=lambda sql:[dict(r) for r in db.execute(sql)]
            manifest=archive.stale_status_manifest(q,100)
            with self.assertRaises(ValueError):
                archive.require_ready(q,100,stale_status=manifest)
            proof={**manifest,"confirmed_external_resolution":True}
            before=db.total_changes
            self.assertEqual(archive.require_ready(q,100,stale_status=proof)["active_orders"],1)
            self.assertEqual(db.total_changes,before)
            db.execute("UPDATE orders SET updated_at=2 WHERE id='active'")
            with self.assertRaisesRegex(ValueError,"records changed"):
                archive.require_ready(q,100,stale_status=proof)
            proof={**archive.stale_status_manifest(q,100),"confirmed_external_resolution":True}
            db.execute("INSERT INTO investor_capital VALUES('capital','Investor',1000,'capital-ref',2,'o')")
            for p in migrations:
                if p.name >= "0033": db.executescript(p.read_text())
            with self.assertRaisesRegex(ValueError,"Non-status obligations"):
                archive.require_ready(q,100,stale_status=proof)
    def test_approval_requires_external_reconciliation_and_actual_opening(self):
        proof={"backup_sha256":"a"*64,"confirmed_reconciled":True,"confirmed_historical_support":True,"confirmed_ticket_archive":True,"confirmed_archive_access":True,"opening_amount":120000,"opening_reference":"owner-verified"}
        self.assertEqual(archive.approval(proof,"a"*64),(120000,"owner-verified"))
        for patch in ({"opening_amount":-1},{"opening_amount":True},{"confirmed_ticket_archive":False},{"backup_sha256":"b"*64}):
            with self.assertRaises(ValueError):
                archive.approval({**proof,**patch},"a"*64)
p_root=p.parents[2]
if __name__=="__main__":
    unittest.main()
