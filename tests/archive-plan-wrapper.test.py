import pathlib,unittest,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1]
class ArchivePlanTests(unittest.TestCase):
    def test_owner_wrapper_syntax_and_no_apply_or_cutover(self):
        file=ROOT/"v4/scripts/codespaces-archive-plan.sh"
        subprocess.run(["bash","-n",str(file)],check=True)
        s=file.read_text()
        for marker in ("ARCHIVE-READY","--orders 5 --claims 2",".opening_amount=0","--reuse-prepared","--print-live-target","PRIVATE-REVIEW.json","--resume","Resuming previously confirmed private archive plan"):
            self.assertIn(marker,s)
        for forbidden in ("--prepare-target","gh workflow run","gh secret set","gh variable set","d1 delete","migrations apply","--force"):
            self.assertNotIn(forbidden,s)
if __name__=="__main__":unittest.main()
