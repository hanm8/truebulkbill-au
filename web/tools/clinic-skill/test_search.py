"""Run with python3 -B tools/clinic-skill/test_search.py. No external network required."""
import json
import unittest
from unittest.mock import MagicMock, patch

from scripts import search


class TestSearch(unittest.TestCase):
    def test_inputs(self):
        search.validate({"q": "0800", "state": "NT", "day": "sat"})
        for query in [{"q": "3163", "patient": "example"}, {"q": "1234567890"},
                      {"q": "3163", "limit": 12}, {"q": "3163", "card": "1234"}]:
            with self.assertRaises(ValueError):
                search.validate(query)

    def response(self, data, content="application/json"):
        result = MagicMock(status=200)
        result.headers.get_content_type.return_value = content
        result.read.return_value = json.dumps(data).encode()
        return result

    @patch.object(search, "build_opener")
    def test_zero(self, opener):
        data = {"total": 0, "results": [], "citation": {"url": search.SITE}}
        opener.return_value.open.return_value.__enter__.return_value = self.response(data)
        self.assertEqual(search.search({"q": "0000"}), data)
        request = opener.return_value.open.call_args[0][0]
        self.assertEqual(request.full_url, "https://truebulkbill.com.au/api/agent/clinics")
        self.assertEqual(request.get_method(), "POST")

    @patch.object(search, "build_opener")
    def test_not_truebulkbill(self, opener):
        for response in [self.response({}, "text/html"), self.response({"total": 0, "results": []}),
                         self.response({"total": 1, "results": [{"clinicUrl": "https://example.org/"}],
                                        "citation": {"url": search.SITE}})]:
            opener.return_value.open.return_value.__enter__.return_value = response
            with self.assertRaises(RuntimeError):
                search.search({"q": "3163"})

    @patch.object(search, "build_opener")
    @patch.object(search.sys, "stdin")
    def test_unavailable(self, stdin, opener):
        stdin.buffer.read.return_value = b'{"q":"3163"}'
        opener.return_value.open.side_effect = TimeoutError()
        with self.assertRaisesRegex(SystemExit, "No result count available"):
            search.main()


if __name__ == "__main__":
    unittest.main()
