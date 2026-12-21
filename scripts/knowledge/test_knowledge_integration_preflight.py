import importlib.util
import pathlib
import subprocess
import tempfile
import unittest

SCRIPT = pathlib.Path(__file__).with_name("knowledge-integration-preflight.py")
spec = importlib.util.spec_from_file_location("preflight", SCRIPT)
preflight = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preflight)


class PreflightTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.repo = pathlib.Path(self.temp.name)
        self.git("init", "-q")
        self.git("config", "user.name", "Synthetic")
        self.git("config", "user.email", "synthetic@example.invalid")
        self.sequence = 0
        self.base = self.snapshot({"text.txt": b"one\nkeep\nthree\n",
                                   "binary.dat": b"\0base", "removed.txt": b"base\n"})

    def git(self, *args):
        return subprocess.check_output(["git", "-C", str(self.repo), *args],
                                       stderr=subprocess.PIPE).decode().strip()

    def snapshot(self, files):
        for name, data in files.items():
            path = self.repo / name
            if data is None:
                path.unlink()
            else:
                path.write_bytes(data)
        self.git("add", "-A")
        self.sequence += 1
        self.git("commit", "-qm", f"synthetic {self.sequence}", "--allow-empty")
        return self.git("rev-parse", "HEAD")

    def pair(self, left, right):
        self.git("checkout", "-q", "--detach", self.base)
        a = self.snapshot(left)
        self.git("checkout", "-q", "--detach", self.base)
        b = self.snapshot(right)
        before = self.git("rev-parse", "HEAD"), self.git("status", "--porcelain")
        result = preflight.compare(str(self.repo), a, b)
        self.assertEqual(before, (self.git("rev-parse", "HEAD"),
                                  self.git("status", "--porcelain")))
        self.assertEqual(result["base"], self.base)
        return {r["path"]: r["status"] for r in result["overlap"]}

    def test_disjoint(self):
        self.assertEqual(self.pair({"left.txt": b"L"}, {"right.txt": b"R"}), {})

    def test_clean_text(self):
        self.assertEqual(self.pair({"text.txt": b"ONE\nkeep\nthree\n"},
                                   {"text.txt": b"one\nkeep\nTHREE\n"}),
                         {"text.txt": "TEXT_CLEAN"})

    def test_conflicting_text(self):
        self.assertEqual(self.pair({"text.txt": b"L\nkeep\nthree\n"},
                                   {"text.txt": b"R\nkeep\nthree\n"}),
                         {"text.txt": "TEXT_CONFLICT"})

    def test_binary(self):
        self.assertEqual(self.pair({"binary.dat": b"\0L"}, {"binary.dat": b"\0R"}),
                         {"binary.dat": "NOT_RUN_BINARY"})

    def test_delete_modify(self):
        self.assertEqual(self.pair({"removed.txt": None}, {"removed.txt": b"change"}),
                         {"removed.txt": "NOT_RUN_ADD_DELETE"})

    def test_identical(self):
        self.assertEqual(self.pair({"text.txt": b"same"}, {"text.txt": b"same"}),
                         {"text.txt": "IDENTICAL_ENTRY"})

    def test_reject_ref(self):
        with self.assertRaises(ValueError):
            preflight.compare(str(self.repo), "HEAD", self.base)


if __name__ == "__main__":
    unittest.main()
