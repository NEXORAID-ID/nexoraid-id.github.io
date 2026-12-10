import importlib.util
import pathlib
import sqlite3
import unittest
spec=importlib.util.spec_from_file_location("restore_check", pathlib.Path(__file__).resolve().parents[1]/"v4/scripts/restore-check.py")
restore=importlib.util.module_from_spec(spec)
spec.loader.exec_module(restore)
class ExactSchemaTests(unittest.TestCase):
    def test_same_data_changed_trigger_is_detected(self):
        baseline=["CREATE TABLE item(id INTEGER PRIMARY KEY, amount INTEGER); CREATE TRIGGER guard BEFORE INSERT ON item WHEN NEW.amount<0 BEGIN SELECT RAISE(ABORT,'negative'); END;"]
        db=sqlite3.connect(":memory:")
        try:
            db.executescript(baseline[0])
            restore.verify_schema_db(db,baseline)
            db.executescript("DROP TRIGGER guard; CREATE TRIGGER guard BEFORE INSERT ON item WHEN NEW.amount<-100 BEGIN SELECT RAISE(ABORT,'negative'); END;")
            with self.assertRaises(ValueError):
                restore.verify_schema_db(db,baseline)
        finally:
            db.close()
if __name__=="__main__":
    unittest.main()
