import contextlib
import importlib.util
import pathlib
import sqlite3
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('guard', ROOT / 'v4/scripts/schema-guard.py')
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)
DDL = "CREATE TABLE customers(id TEXT PRIMARY KEY); CREATE TABLE orders(id TEXT PRIMARY KEY, customer_id TEXT REFERENCES customers(id), amount INTEGER CHECK(amount >= 0)); CREATE INDEX order_customer ON orders(customer_id);"
NEXT = "CREATE VIEW totals AS SELECT customer_id, SUM(amount) AS total FROM orders GROUP BY customer_id;"

class GuardTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.directory = pathlib.Path(tmp.name)
        self.names = ['0001_initial.sql', '0002_view.sql']
        for name, ddl in zip(self.names, (DDL, NEXT)):
            (self.directory / name).write_text(ddl)
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.executescript(DDL + NEXT)
        self.db.row_factory = sqlite3.Row

    def query(self, sql):
        self.assertEqual(sql, guard.contract.QUERY)
        return [dict(r) for r in self.db.execute(sql)]

    def check(self, names=None):
        guard.verify_replay(self.query, self.names if names is None else names, self.directory)

    def test_full_schema(self): self.check()
    def test_prefix_schema(self):
        self.db.execute('DROP VIEW totals')
        self.check(self.names[:1])
    def test_nonprefix_rejected(self):
        for bad in ([], self.names[::-1], self.names[1:], self.names + ['0003_extra.sql']):
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, 'exact migration prefix'):
                self.check(bad)
    def test_prefix_with_extra_view_rejected(self):
        with self.assertRaisesRegex(ValueError, 'Schema contract drift'):
            self.check(self.names[:1])
    def test_missing_index_rejected(self):
        self.db.execute('DROP INDEX order_customer')
        with self.assertRaisesRegex(ValueError, 'Schema contract drift'): self.check()
    def test_wrong_view_rejected(self):
        self.db.executescript('DROP VIEW totals; CREATE VIEW totals AS SELECT COUNT(*) FROM orders;')
        with self.assertRaisesRegex(ValueError, 'Schema contract drift'): self.check()
    def test_provider_metadata_ignored(self):
        self.db.execute('CREATE TABLE d1_migrations(name TEXT)')
        self.check()
    def test_existing_expected_db_row_factory_unchanged(self):
        with contextlib.closing(sqlite3.connect(':memory:')) as expected:
            expected.executescript(DDL + NEXT)
            self.assertIsNone(expected.row_factory)
            guard.verify_expected(self.query, expected)
            self.assertIsNone(expected.row_factory)
    def test_no_remote_mutation(self):
        self.db.execute("INSERT INTO customers VALUES ('fixture')")
        before = self.db.total_changes
        self.check()
        self.assertEqual(self.db.total_changes, before)

if __name__ == '__main__': unittest.main()
