import importlib.util
import pathlib
import unittest
from unittest.mock import patch
from datetime import datetime,timezone
ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("rehearsal",ROOT/"v4/scripts/rehearse-verified-backup.py")
r=importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)
class RehearsalTests(unittest.TestCase):
    def setUp(self):
        self.sha="a"*64
        self.candidate="b"*40
        self.name="0028_direct_payment_corrections.sql"
        self.e={"backup_only":True,"isolated_upgrade_rehearsed":False,"external_encrypted_copy":True,"isolated_restore_verified":True,"independent_totals_matched":True,"attachment_checksums_matched":True,"backup_sha256":self.sha,"backup_candidate_sha":"c"*40,"pending_migrations":[self.name],"verified_at":datetime.now(timezone.utc).isoformat()}
    def test_requires_verified_matching_backup(self):
        self.assertEqual(r.validate_evidence(self.e,self.sha),[self.name])
        for bad in ({"backup_only":False},{"isolated_upgrade_rehearsed":True},{"external_encrypted_copy":False},{"backup_sha256":"d"*64},{"pending_migrations":[]},{"backup_candidate_sha":"bad"}):
            with self.assertRaises(ValueError):
                r.validate_evidence({**self.e,**bad},self.sha)
    def test_rejects_changed_migration_bytes(self):
        with patch.object(r,"read_source",return_value=(["0001_fixture.sql"],{},{})),patch.object(r.backup,"pending_digest",side_effect=[([self.name],"e"*64),([self.name],"f"*64)]):
            with self.assertRaisesRegex(ValueError,"Pending migration changed"):
                r.rehearse("synthetic",self.e,self.sha,self.candidate)
    def test_rehearsal_does_not_grant_migration_authority(self):
        import hashlib
        sql=b"CREATE TABLE fixture(id TEXT);"
        digest=hashlib.sha256(self.name.encode()+b"\0"+sql+b"\0").hexdigest()
        with patch.object(r,"read_source",return_value=(["0001_fixture.sql"],{"counts":{}},{"active_orders":5})),patch.object(r.backup,"pending_digest",return_value=([self.name],digest)),patch.object(r.backup,"run",return_value=sql),patch.object(r.restore,"verify") as verify:
            result=r.rehearse("synthetic",self.e,self.sha,self.candidate)
            verify.assert_called_once_with("synthetic",{"counts":{}},migrations=[sql.decode()])
            self.assertTrue(result["offline_rehearsal_verified"])
            self.assertFalse(result["migration_authorized"])
            self.assertFalse(result["production_changed"])
            self.assertFalse(result["current_live_reconciliation"])
            self.assertEqual(result["source_obligations_at_backup"]["active_orders"],5)
if __name__=="__main__":
    unittest.main()
