"""No networks or CLI processes. Run with python3 src/test_quota.py."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import quotas


class QuotaTest(unittest.TestCase):
    def test_pools(self):
        items = quotas.parse_qoder(
            "Plan Credits Used: 200/200   Org Resource Package: 130/1,000"
        )
        self.assertEqual([m["left"] for m in items], [0, 870])

    def test_allowlist(self):
        entry = {
            "name": "Monthly",
            "cap": 10,
            "left": 1.25,
            "unit": "USD",
            "ignored": "omitted",
        }
        row = {"label": "Example", "at": 123, "meters": [entry], "ignored": "omitted"}
        with tempfile.TemporaryDirectory() as d, patch.object(
            quotas, "ROOT", Path(d)
        ), patch.object(quotas, "sources", return_value={}):
            self.assertEqual(quotas.snapshot(), [])
            (Path(d) / "quotas.json").write_text(json.dumps([row]))
            self.assertNotIn("omitted", str(quotas.snapshot()))
            entry["left"] = 11
            with self.assertRaises(ValueError):
                quotas.serialize(row)


if __name__ == "__main__":
    unittest.main()
