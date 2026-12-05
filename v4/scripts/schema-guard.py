"""Read-only structural gate for existing Fresh Start source and target."""
import importlib.util
import pathlib
import sqlite3

ROOT = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("schema_contract", ROOT / "audit/session02/schema_contract.py")
contract = importlib.util.module_from_spec(spec)
spec.loader.exec_module(contract)


def verify_expected(query, db):
    def local(sql):
        cur = db.cursor()
        cur.row_factory = sqlite3.Row
        try:
            return [dict(row) for row in cur.execute(sql)]
        finally:
            cur.close()
    if contract.contract(query) != contract.contract(local):
        raise ValueError("Schema contract drift: table/index/trigger/view definitions differ")


def verify_replay(query, migrations, directory=None):
    paths = contract.migration_paths(directory if directory is not None else ROOT / "v4/migrations")
    if not isinstance(migrations, list) or not migrations or migrations != [p.name for p in paths[:len(migrations)]]:
        raise ValueError("Schema contract requires exact migration prefix")
    db = sqlite3.connect(":memory:")
    try:
        db.execute("PRAGMA foreign_keys=ON")
        for p in paths[:len(migrations)]:
            db.executescript(p.read_text(encoding="utf-8"))
        verify_expected(query, db)
    finally:
        db.close()
