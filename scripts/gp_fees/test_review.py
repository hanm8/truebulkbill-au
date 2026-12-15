"""The local audit report contains only a summary of public clinic evidence."""

import json
import tempfile
import unittest
from pathlib import Path

from review import public_url, write_report


class ReviewPageTest(unittest.TestCase):
    def test_only_https_evidence(self):
        self.assertIsNone(public_url("javascript:alert(1)"))
        self.assertIsNone(public_url("https://user:secret@example.org/path"))
        self.assertIsNone(public_url("https://[broken"))
        self.assertEqual(
            public_url("https://example.org/fees"), "https://example.org/fees"
        )

    def test_report_is_inert_and_excludes_private_fields(self):
        item = {
            "key": "test",
            "name": "Example </script><em>",
            "comparison": "review",
            "fetch": "read",
        }
        item.update({"errors": ["internal trace"], "website": "javascript:alert(1)"})
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            approvals = root / "approved.json"
            approvals.write_text(
                json.dumps({"test": {"note": "private comment", "billing": "private"}})
            )
            snapshot = {"governmentAsOf": "2026-12-15", "practices": [{"key": "test"}]}
            html = write_report(root, [item], snapshot, approvals).read_text(
                encoding="utf-8"
            )
        self.assertNotIn("</script><em>", html)
        self.assertNotIn("private comment", html)
        self.assertNotIn("internal trace", html)
        self.assertNotIn("javascript:", html)
        self.assertNotIn("__AUDIT_JSON__", html)
        self.assertIn("function scopeRows", html)
        content = html.split('id="audit">', 1)[1].split("</script>", 1)[0]
        self.assertEqual(json.loads(content)["rows"][0]["name"], item["name"])
