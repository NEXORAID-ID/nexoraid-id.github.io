import importlib.util
import pathlib
import sqlite3
import unittest
from contextlib import closing

p = pathlib.Path(__file__).with_name('schema_contract.py')
spec = importlib.util.spec_from_file_location('schema_contract', p)
contract = importlib.util.module_from_spec(spec)
spec.loader.exec_module(contract)
DDL = '''
CREATE TABLE customers(id TEXT PRIMARY KEY);
CREATE TABLE orders(id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), amount INTEGER NOT NULL CHECK(amount >= 0));
CREATE UNIQUE INDEX order_customer_unique ON orders(customer_id);
CREATE TRIGGER amount_guard BEFORE UPDATE OF amount ON orders WHEN NEW.amount < OLD.amount BEGIN SELECT RAISE(ABORT,'amount decrease'); END;
CREATE VIEW order_totals AS SELECT customer_id, SUM(amount) AS total FROM orders GROUP BY customer_id;
'''

def fixture(ddl=DDL):
    db = sqlite3.connect(':memory:')
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    db.executescript(ddl)
    return db

class SchemaContractTests(unittest.TestCase):
    def verify(self, ddl=DDL, extra=''):
        with closing(fixture(ddl)) as db:
            db.executescript(extra)
            contract.verify(lambda sql: [dict(r) for r in db.execute(sql)], fixture)

    def test_exact_match(self): self.verify()
    def test_provider_metadata_ignored(self): self.verify(extra='CREATE TABLE d1_migrations(name TEXT); CREATE INDEX d1_migration_names ON d1_migrations(name); CREATE TABLE _cf_KV(key TEXT);')
    def test_missing_index(self):
        with self.assertRaises(ValueError): self.verify(extra='DROP INDEX order_customer_unique;')
    def test_nonunique_index(self):
        with self.assertRaises(ValueError): self.verify(DDL.replace('CREATE UNIQUE INDEX','CREATE INDEX'))
    def test_missing_foreign_key(self):
        with self.assertRaises(ValueError): self.verify(DDL.replace(' REFERENCES customers(id)',''))
    def test_weakened_check(self):
        with self.assertRaises(ValueError): self.verify(DDL.replace('amount >= 0','amount >= -1'))
    def test_missing_trigger(self):
        with self.assertRaises(ValueError): self.verify(extra='DROP TRIGGER amount_guard;')
    def test_trigger_literal_drift(self):
        with self.assertRaises(ValueError): self.verify(DDL.replace('amount decrease','amount  decrease'))
    def test_view_drift(self):
        with self.assertRaises(ValueError): self.verify(DDL.replace('SUM(amount)','COUNT(amount)'))
    def test_unknown_table(self):
        with self.assertRaises(ValueError): self.verify(extra='CREATE TABLE unclassified(id TEXT);')
    def test_invalid_inventory(self):
        for rows in (None, [], [{'type':'table','name':'orders','tbl_name':'orders','sql':None}]):
            with self.subTest(rows=rows), self.assertRaises(ValueError): contract.verify(lambda _: rows, fixture)
    def test_duplicate_object(self):
        with closing(fixture()) as db:
            rows = [dict(r) for r in db.execute(contract.QUERY)]
            with self.assertRaises(ValueError): contract.verify(lambda _: rows + [rows[0]], fixture)


class SnapshotTests(unittest.TestCase):
    def setUp(self):
        import tempfile
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.migrations = self.root / 'migrations'
        self.migrations.mkdir()
        self.migration = self.migrations / '0001_initial.sql'
        self.migration.write_text(DDL)
        self.snapshot = self.root / 'snapshot.sqlite'
        with closing(sqlite3.connect(self.snapshot)) as db:
            db.executescript(DDL + "CREATE TABLE d1_migrations(name TEXT NOT NULL); INSERT INTO d1_migrations VALUES ('0001_initial.sql');")
            db.commit()

    def run_audit(self):
        return contract.audit_snapshot(self.snapshot, self.migrations)

    def test_snapshot_unchanged(self):
        before = self.snapshot.read_bytes()
        result = self.run_audit()
        self.assertTrue(result['structural_parity'])
        self.assertFalse(result['cutover_authorized'])
        self.assertEqual(self.snapshot.read_bytes(), before)

    def test_ledger_drift(self):
        with closing(sqlite3.connect(self.snapshot)) as db:
            db.execute("UPDATE d1_migrations SET name='0002_wrong.sql'")
            db.commit()
        with self.assertRaises(ValueError): self.run_audit()

    def test_missing_index_snapshot(self):
        with closing(sqlite3.connect(self.snapshot)) as db:
            db.execute('DROP INDEX order_customer_unique')
            db.commit()
        with self.assertRaises(ValueError): self.run_audit()

    def test_fk_violation(self):
        with closing(sqlite3.connect(self.snapshot)) as db:
            db.execute("INSERT INTO orders VALUES ('o','missing',1)")
            db.commit()
        with self.assertRaises(ValueError): self.run_audit()

    def test_reject_wal(self):
        pathlib.Path(str(self.snapshot) + '-wal').touch()
        with self.assertRaises(ValueError): self.run_audit()

    def test_sequence_gap(self):
        self.migration.rename(self.migrations / '0002_initial.sql')
        with self.assertRaises(ValueError): self.run_audit()

    def test_missing_snapshot_not_created(self):
        self.snapshot.unlink()
        with self.assertRaises(FileNotFoundError): self.run_audit()
        self.assertFalse(self.snapshot.exists())

if __name__ == '__main__': unittest.main()
