import importlib.util
import pathlib
import sqlite3
import unittest

SPEC = importlib.util.spec_from_file_location("restore_check", pathlib.Path(__file__).resolve().parents[1] / "v4/scripts/restore-check.py")
restore = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(restore)

class CoreRecordDigestTests(unittest.TestCase):
    def test_same_count_same_total_changed_record_detected(self):
        db=sqlite3.connect(":memory:")
        try:
            db.row_factory=sqlite3.Row
            db.executescript("CREATE TABLE orders(id TEXT PRIMARY KEY, amount INTEGER, note TEXT); INSERT INTO orders VALUES('a',100,NULL),('b',200,'fixture');")
            def query(sql): return [dict(r) for r in db.execute(sql)]
            def snapshot(): return restore.core_record_digests(query,{"orders"},{"orders":2})
            before=snapshot()
            db.executescript("UPDATE orders SET amount=200 WHERE id='a'; UPDATE orders SET amount=100 WHERE id='b';")
            self.assertEqual(db.execute("SELECT SUM(amount) FROM orders").fetchone()[0],300)
            self.assertNotEqual(before,snapshot())
            db.executescript("UPDATE orders SET amount=100 WHERE id='a'; UPDATE orders SET amount=200 WHERE id='b';")
            self.assertEqual(before,snapshot())
        finally:
            db.close()

if __name__ == "__main__":
    unittest.main()
