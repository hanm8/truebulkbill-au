import json
import unittest
from unittest.mock import mock_open, patch

from region import Region, coordinate
from source import (
    address_norm,
    close,
    identity,
    load_candidates,
    norm,
    postcode,
    record,
)


class SourceTests(unittest.TestCase):
    def test_normalization(self):
        self.assertEqual(
            address_norm("12 Main Street, MELBOURNE VIC 3000 Australia"),
            address_norm("12 MAIN ST MELBOURNE VIC 3000"),
        )
        self.assertEqual(postcode("12 Main Street Melbourne VIC 3000"), "3000")
        self.assertEqual(norm(None), "")
        a = record("Clinic A", "12 Main Street Melbourne VIC 3000", None, None, -37.8, 144.9)
        b = record("Clinic B", "12 Main Street Melbourne VIC 3000", None, None, -37.8, 144.9)
        c = record("Clinic A", "14 Main Street Melbourne VIC 3000", None, None, -37.8, 144.9)
        self.assertNotEqual(identity(a), identity(b))
        self.assertNotEqual(identity(a), identity(c))

    def test_coordinates(self):
        self.assertIsNone(coordinate("nan"))
        self.assertIsNone(coordinate(None))
        self.assertEqual(coordinate("144.9"), 144.9)

    def test_boundary_hole(self):
        data = {
            "features": [
                {
                    "properties": {"gccsa_code_2021": "2GMEL"},
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [
                            [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]],
                            [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]],
                        ],
                    },
                }
            ]
        }
        with patch("pathlib.Path.read_text", return_value=json.dumps(data)):
            region = Region("unused")
        self.assertTrue(region.contains(3, 3))
        self.assertFalse(region.contains(1.5, 1.5))
        self.assertTrue(region.contains(0, 2))
        self.assertFalse(region.contains(5, 2))

    def test_reconciliation(self):
        address = "12 Main Street Melbourne VIC 3000"
        gp = {
            "features": [{"state": "VIC", "name": "Clinic A", "address": address, "lat": -37.8, "lng": 144.9}]
        }
        clinics = [
            {
                "category": "gp",
                "state": "VIC",
                "name": name,
                "address": addr,
                "lat": -37.8,
                "lng": 144.9,
                "slug": slug,
            }
            for name, addr, slug in [
                ("Clinic A", address, "first"),
                ("Clinic A", address, "second"),
                ("Clinic B", address, "different-name"),
                ("Clinic A", "14 Main Street Melbourne VIC 3000", "different-address"),
            ]
        ]
        csv_data = "STATE,GA_CLASS,NHSD_SERVICE_TYPE,OPERATIONALSTATUS,ORGANISATION_NAME,ADDRESS,SUBURB,POSTCODE,LATITUDE,LONGITUDE,NHSD_SERVICE_ID\n"
        with (
            patch("source.Region") as region,
            patch("source.Path.open", mock_open(read_data=csv_data)),
            patch("source.read_json", side_effect=[gp, clinics]),
        ):
            region.return_value.contains.return_value = True
            result = load_candidates("boundary", "ga", "gp", "clinics")
        self.assertEqual(len(result), 3)
        merged = next(r for r in result if r["slug"] == "first")
        self.assertTrue(merged["government"])
        self.assertEqual(merged["aliasSlugs"], ["second"])
        self.assertEqual(len({r["key"] for r in result}), 3)

    def test_close(self):
        a = record("A", "1 Main St", None, "3000", -37.8, 144.9)
        b = record("A", "1 Main St", None, "3000", -37.7, 144.9)
        self.assertFalse(close(a, b))


if __name__ == "__main__":
    unittest.main()
