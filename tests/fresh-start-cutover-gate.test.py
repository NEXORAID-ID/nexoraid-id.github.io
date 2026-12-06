import unittest
import pathlib
import importlib.util
from datetime import datetime,timezone,timedelta
p=pathlib.Path(__file__).resolve().parents[1]/"v4/scripts/fresh-start-cutover-gate.py"
spec=importlib.util.spec_from_file_location("gate",p)
gate=importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
class GateTests(unittest.TestCase):
    def test_binding_parsing_and_owner_authorized_switch(self):
        old="00000000-0000-4000-8000-000000000001"
        new="00000000-0000-4000-8000-000000000002"
        now=datetime.now(timezone.utc)
        self.assertEqual(gate.parse_binding({"success":True,"result":{"bindings":[{"name":"DB","type":"d1","id":old}]}}),old)
        with self.assertRaises(ValueError):
            gate.parse_binding({"success":True,"result":{"bindings":[{"name":"DB","type":"d1","id":old,"database_id":new}]}})
        c={"name":"nexoraid-v4","vars":{"PUBLIC_ORIGIN":"https://nexoraid-v4.nexoraid.workers.dev","RELEASE_SHA":"a"*40,"MAINTENANCE_MODE":"true"},"d1_databases":[{"binding":"DB","database_id":new,"database_name":"nexoraid-v4-fresh-20261201"}]}
        e={"prepared":True,"production_changed":False,"confirmed_trial":True,"confirmed_freeze":True,"source_id":old,"target_id":new,"target_name":"nexoraid-v4-fresh-20261201","candidate_sha":"a"*40,"backup_sha256":"b"*64,"source_config_sha256":"c"*64,"source_trial_sha256":"d"*64,"verified_at":now.isoformat()}
        self.assertTrue(gate.decision(c,old,e,now))
        archive={**e,"confirmed_trial":False,"confirmed_archive":True,"source_durable_sha256":"e"*64,"target_opening_sha256":"f"*64}
        self.assertTrue(gate.decision(c,old,archive,now))
        for invalid in ({**archive,"confirmed_trial":True},{**archive,"source_durable_sha256":""}):
            with self.assertRaises(ValueError):
                gate.decision(c,old,invalid,now)
        self.assertFalse(gate.decision(c,new,None,now))
        for evidence in [None,{**e,"candidate_sha":"f"*40},{**e,"source_id":new},{**e,"verified_at":(now-timedelta(days=2)).isoformat()}]:
            with self.assertRaises(ValueError):
                gate.decision(c,old,evidence,now)
        with self.assertRaises(ValueError):
            gate.decision({**c,"vars":{**c["vars"],"MAINTENANCE_MODE":"false"}},old,e,now)
    def test_live_backup_resolves_only_unique_recognized_actual_binding(self):
        old="00000000-0000-4000-8000-000000000001"
        new="00000000-0000-4000-8000-000000000002"
        rows=[{"uuid":old,"name":"nexoraid-v4"},{"uuid":new,"name":"nexoraid-v4-fresh-20261205"}]
        self.assertEqual(gate.resolve_live_target(old,rows),{"database_id":old,"database_name":"nexoraid-v4"})
        self.assertEqual(gate.resolve_live_target(new,rows)["database_name"],"nexoraid-v4-fresh-20261205")
        for invalid in ([],[rows[1]],[*rows,rows[0]],[*rows,{"uuid":"other","name":"nexoraid-v4"}],[{"uuid":old,"name":"unknown"}]):
            with self.assertRaises(ValueError):
                gate.resolve_live_target(old,invalid)
if __name__=="__main__":
    unittest.main()
