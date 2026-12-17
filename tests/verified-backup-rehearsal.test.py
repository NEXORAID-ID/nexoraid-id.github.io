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
    def test_only_exact_appended_seller_migration_may_rehearse_existing_ciphertext(self):
        import hashlib
        old=b"CREATE TABLE old_fixture(id TEXT);"
        new=b"CREATE TABLE new_fixture(id TEXT);"
        next_name="0029_seller_finance.sql"
        digest=lambda files:hashlib.sha256(b"".join(n.encode()+b"\0"+v+b"\0" for n,v in files)).hexdigest()
        prior=digest([(self.name,old)])
        current=digest([(self.name,old),(next_name,new)])
        def run(args):
            return old if args[-1].endswith(self.name) else new
        with patch.object(r,"read_source",return_value=(["0001_fixture.sql"],{"counts":{}},{})),patch.object(r.backup,"pending_digest",side_effect=[([self.name,next_name],current),([self.name],prior)]),patch.object(r.backup,"run",side_effect=run),patch.object(r.restore,"verify") as verify:
            result=r.rehearse("synthetic",self.e,self.sha,self.candidate,allow_appended_seller=True)
            verify.assert_called_once_with("synthetic",{"counts":{}},migrations=[old.decode(),new.decode()])
            self.assertFalse(result["migration_authorized"])
        with patch.object(r,"read_source",return_value=(["0001_fixture.sql"],{},{})),patch.object(r.backup,"pending_digest",side_effect=[([self.name,next_name],current),([self.name],prior)]):
            with self.assertRaisesRegex(ValueError,"Pending migration changed"):
                r.rehearse("synthetic",self.e,self.sha,self.candidate)
        with patch.object(r,"read_source",return_value=(["0001_fixture.sql"],{},{})),patch.object(r.backup,"pending_digest",side_effect=[([self.name,next_name],current),([self.name],prior)]),patch.object(r.backup,"run",return_value=b"changed"):
            with self.assertRaisesRegex(ValueError,"Previously rehearsed"):
                r.rehearse("synthetic",self.e,self.sha,self.candidate,allow_appended_seller=True)

class TransferredRepositoryBackupTests(unittest.TestCase):
    def test_exact_repo_identity_and_workflow(self):
        sha = "a"*40
        recipient = "age1" + "q"*58
        repo = "jxxzy/nexoraid-id.github.io"
        env = {"GITHUB_ACTIONS":"true","CI":"true","RUNNER_ENVIRONMENT":"github-hosted","GITHUB_REPOSITORY":repo,"GITHUB_REPOSITORY_ID":"1385964125","GITHUB_REF":"refs/heads/main","GITHUB_EVENT_NAME":"workflow_dispatch","GITHUB_WORKFLOW_REF":repo+"/.github/workflows/cloudflare-v4.yml@refs/heads/main","NEXORAID_AUTO_BACKUP_APPROVED":"true","NEXORAID_WRITERS_FROZEN":"true","GITHUB_SHA":sha}
        check=lambda e: r.backup.approved_ci_mode(e,sha,recipient,"jxxzy/nexoraid-private-backup")
        self.assertTrue(check(env))
        old="NEXORAID-ID/nexoraid-id.github.io"
        self.assertTrue(check({**env,"GITHUB_REPOSITORY":old,"GITHUB_WORKFLOW_REF":old+"/.github/workflows/cloudflare-v4.yml@refs/heads/main"}))
        for change in ({"GITHUB_REPOSITORY_ID":"1"},{"GITHUB_REPOSITORY_ID":""},{"GITHUB_REPOSITORY":"other/nexoraid-id.github.io"},{"GITHUB_WORKFLOW_REF":old+"/.github/workflows/cloudflare-v4.yml@refs/heads/main"},{"GITHUB_EVENT_NAME":"push"},{"NEXORAID_WRITERS_FROZEN":"false"}):
            self.assertFalse(check({**env,**change}))

if __name__=="__main__":
    unittest.main()
