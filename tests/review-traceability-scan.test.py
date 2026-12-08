import unittest
import importlib.util
from pathlib import Path
spec=importlib.util.spec_from_file_location("review",Path(__file__).resolve().parents[1]/"v4/security/review-traceability-scan.py")
review=importlib.util.module_from_spec(spec)
spec.loader.exec_module(review)
class Review(unittest.TestCase):
    def fixture(self):
        return [{"Commit":review.COMMIT,"File":review.PATH,"StartLine":1,"EndLine":1,"RuleID":"generic-api-key","Secret":"a"*40} for _ in range(77)]
    def test_exact_match_and_substring(self):
        rows=self.fixture()
        rows[0]["Secret"]="a"*37
        self.assertTrue(review.verify_matches(rows,{"a"*40}))
    def test_wrong_location_or_secret_fails(self):
        for key,value in [("Commit","b"*40),("File","other.json"),("RuleID","github-pat"),("StartLine",2),("Secret","b"*40),("Secret","a"*31),("Secret",None)]:
            rows=self.fixture()
            rows[0][key]=value
            self.assertFalse(review.verify_matches(rows,{"a"*40}))
        self.assertFalse(review.verify_matches(self.fixture()[:-1],{"a"*40}))
if __name__=="__main__":unittest.main()
