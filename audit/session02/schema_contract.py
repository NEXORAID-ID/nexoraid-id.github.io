"""Read-only SQLite/D1 schema contract comparison; fail closed on structural drift."""
from contextlib import closing
import sqlite3

QUERY = "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE type IN ('table','index','trigger','view') ORDER BY type,name"
PROVIDER_TABLES = frozenset({'d1_migrations', '_cf_KV', '_cf_METADATA'})
TYPES = frozenset({'table', 'index', 'trigger', 'view'})


def contract(query):
    result = {}
    rows = query(QUERY)
    if not isinstance(rows, list):
        raise ValueError('Invalid schema inventory')
    for row in rows:
        if not isinstance(row, dict) or set(row) != {'type', 'name', 'tbl_name', 'sql'}:
            raise ValueError('Invalid schema row')
        kind, name, table, sql = (row[k] for k in ('type','name','tbl_name','sql'))
        if kind not in TYPES or not isinstance(name, str) or not name or not isinstance(table, str) or not table:
            raise ValueError('Invalid schema object')
        if name.lower().startswith('sqlite_') or table.lower().startswith('sqlite_') or table in PROVIDER_TABLES:
            continue
        if not isinstance(sql, str) or not sql.strip():
            raise ValueError('Missing application schema definition')
        key = (kind, name)
        if key in result:
            raise ValueError('Duplicate schema object')
        # Preserve exact stored SQL; normalizing whitespace inside literals could hide drift.
        result[key] = (table, sql)
    if not result:
        raise ValueError('Empty application schema inventory')
    return result


def verify(query, fixture):
    with closing(fixture()) as db:
        db.row_factory = sqlite3.Row
        expected = contract(lambda sql: [dict(row) for row in db.execute(sql)])
    if contract(query) != expected:
        raise ValueError('Target schema contract drift: table/index/trigger/view definitions differ')


def migration_paths(directory):
    import re
    paths = sorted(directory.glob('*.sql'))
    if not paths or any(not re.fullmatch(r'\d{4}_[a-z0-9_]+\.sql', p.name) or int(p.name[:4]) != i for i, p in enumerate(paths, 1)):
        raise ValueError('Invalid migration sequence')
    return paths


def audit_snapshot(database, migrations):
    """Inspect an OFFLINE SQLite snapshot only; never open a remote D1 connection."""
    from pathlib import Path
    database = Path(database).resolve(strict=True)
    if not database.is_file() or any(Path(str(database) + suffix).exists() for suffix in ('-wal', '-shm', '-journal')):
        raise ValueError('Require a closed standalone SQLite snapshot')
    paths = migration_paths(Path(migrations))
    def fixture():
        db = sqlite3.connect(':memory:')
        try:
            db.execute('PRAGMA foreign_keys=ON')
            for p in paths:
                db.executescript(p.read_text(encoding='utf-8'))
            return db
        except BaseException:
            db.close()
            raise
    with closing(sqlite3.connect(database.as_uri() + '?mode=ro&immutable=1', uri=True)) as db:
        db.execute('PRAGMA query_only=ON')
        db.execute('PRAGMA trusted_schema=OFF')
        db.row_factory = sqlite3.Row
        actual = [r[0] for r in db.execute('SELECT name FROM d1_migrations ORDER BY name')]
        if actual != [p.name for p in paths]:
            raise ValueError('Migration ledger differs from exact expected sequence')
        verify(lambda q: [dict(r) for r in db.execute(q)], fixture)
        if db.execute('PRAGMA foreign_key_check').fetchone() is not None:
            raise ValueError('Foreign key integrity failed')
        if [r[0] for r in db.execute('PRAGMA quick_check')] != ['ok']:
            raise ValueError('SQLite integrity failed')
    return {'read_only': True, 'schema_versions': len(paths), 'structural_parity': True, 'integrity': True, 'cutover_authorized': False}


def main():
    import argparse
    import json
    from pathlib import Path
    p = argparse.ArgumentParser(description='Offline schema audit (never a cutover authorization)')
    p.add_argument('--snapshot', type=Path, required=True)
    p.add_argument('--migrations', type=Path, default=Path(__file__).resolve().parents[2] / 'v4/migrations')
    a = p.parse_args()
    try:
        print(json.dumps(audit_snapshot(a.snapshot, a.migrations), sort_keys=True))
    except (OSError, ValueError, sqlite3.Error):
        p.exit(1, 'Offline schema audit blocked; no database writes attempted.\n')


if __name__ == '__main__':
    main()
