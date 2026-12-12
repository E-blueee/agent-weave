"""Exercise the ACP helper with a disposable process. No account required."""

import sys
import tempfile
import unittest
from pathlib import Path

from qoder_acp import check, provider


class ProviderTest(unittest.TestCase):
    def test_args_are_separate(self):
        self.assertEqual(provider(sys.executable)["config"]["commandArgs"], ["--acp"])
        with tempfile.TemporaryDirectory(prefix="alternate profile ") as profile:
            config = provider(sys.executable, profile)
            self.assertEqual(config["driver"], "acpRegistry")
            self.assertEqual(config["config"]["source"], "local")
            self.assertEqual(config["config"]["commandArgs"],
                             ["--config-dir", str(Path(profile).resolve()), "--acp"])

    def test_missing_cli(self):
        with self.assertRaises(ValueError):
            provider("/missing/executable")

    def test_initialization(self):
        header = """
import json, sys
request = json.loads(sys.stdin.readline())
assert request['method'] == 'initialize'
assert request['params']['protocolVersion'] == 1
"""
        for good, script in [
            (True, """print(json.dumps(dict(jsonrpc="2.0", id=1,
                result=dict(protocolVersion=1, agentCapabilities={}))))"""),
            (False, "print('unrecognized output')"),
            (False, """print(json.dumps(dict(jsonrpc="2.0", id=1, error={})))"""),
            (False, "import time; time.sleep(10)"),
        ]:
            with self.subTest(script=script):
                config = {"commandPath": sys.executable, "commandArgs": ["-c", header+script]}
                if good:
                    check(config, timeout=2)
                else:
                    with self.assertRaises(ValueError):
                        check(config, timeout=0.5)


if __name__ == "__main__":
    unittest.main()
