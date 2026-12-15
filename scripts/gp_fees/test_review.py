"""The local audit report contains only a summary of public clinic evidence."""

import json
import tempfile
import unittest
from pathlib import Path

from review import public_url, reviewed_policy, write_report


class ReviewPageTest(unittest.TestCase):
    def test_checked_rules_are_bilingual_and_price_free(self):
        line = {"kind": "age", "en": "Under 16.", "zh": "未满 16 岁。"}
        self.assertEqual(reviewed_policy({"lines": [line]})["zh"], line["zh"])
        for bad in ({"en": ""}, {"zh": "收费 28 澳元"}, {"kind": "secret"},
                    {"en": "Fee $35"}, {"private": "sensitive"}, {"en": "USD 60 dollars"}):
            with self.assertRaises(ValueError):
                reviewed_policy({"lines": [{**line, **bad}]})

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
            "standardFeeCandidate": 88.75,
            "standardFeeSource": "https://example.org/historical-price",
            "reviewNoteZh": "收费 50 元",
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
        self.assertNotIn("88.75", html)
        self.assertNotIn("historical-price", html)
        self.assertNotIn("收费 50 元", html)
        self.assertNotIn("internal trace", html)
        self.assertNotIn("javascript:", html)
        self.assertNotIn("__AUDIT_JSON__", html)
        self.assertIn("function scopeRows", html)
        content = html.split('id="audit">', 1)[1].split("</script>", 1)[0]
        self.assertEqual(json.loads(content)["rows"][0]["name"], item["name"])
