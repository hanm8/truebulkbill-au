"""Synthetic tests. No clinic or booking site network access."""

import json
import socket
import sys
import unittest
from datetime import date, datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from audit_gp_fees import hotdoc_results, public_item
from gp_fees.billing import analyse, classify, future_change, reconcile, standard_fee
from gp_fees.fetch import (
    Page,
    Rules,
    Stop,
    clean_url,
    collect,
    hotdoc_link,
    read_public,
)

TODAY = date(2026, 12, 15)
STAMP = int(datetime(2026, 12, 15, tzinfo=timezone.utc).timestamp())
HOME = "https://clinic.example/"
BOOKING = "https://www.hotdoc.com.au/medical-centres/example-VIC-3163/test-centre/doctors"
SITE = dict(
    key="12345678901234567890",
    website=HOME,
    feesUrl=HOME + "fees",
    name="Example GP",
    address="5 Main Street",
    suburb="Carnegie",
    postcode="3163",
    phone="0399999999",
    curated=False,
    government=False,
    slug=None,
    aliasSlugs=[],
    needsReview=False,
    lat=-37.8,
    lng=145.0,
)
INTRO = "Example GP, 5 Main St, Carnegie VIC 3163. 03 9999 9999\n"


class BillingTests(unittest.TestCase):
    def test_avoid_false_unconditional_claims(self):
        for text in (
            "We do not bulk bill Medicare patients.",
            "Vaccinations are bulk billed for all Medicare patients.",
            "Pathology is fully bulk billed.",
            "We no longer bulk bill all patients.",
            "Dr Nadia bulk bills all patients.",
            "Dr. Nadia bulk bills all patients.",
            "We bulk bill all patients on weekdays.",
            "We bulk bill all scheduled appointments.",
            "Select eligible medical services are bulk billed for all Medicare-eligible patients.",
            "We bulk bill all patients.\nWalk-ins cost $80.",
            "We are a bulk billing clinic.",
            "Do you bulk bill all patients?",
            "We are a mixed billing clinic.\nFully bulk billed for all patients.",
            "From 1 January 2025 and from 1 January 2027 we will fully bulk bill patients.",
            "Effective 2027-01-01\nWe bulk bill all patients.",
            "Next month we will fully bulk bill all patients.",
            "All patients are bulk billed for blood tests.",
            "All patients are bulk billed if they are under the age of 12.",
            "We bulk bill children under 16 and concession card holders.",
        ):
            with self.subTest(text=text):
                self.assertNotEqual(classify(text, TODAY), "all")

    def test_parses_single_statement_not_non_medicare_exceptions(self):
        self.assertEqual(
            classify(
                "We bulk bill all patients with Medicare.\nPrivate fees for non-Medicare visitors.", TODAY
            ),
            "all",
        )
        self.assertEqual(classify("We are a mixed billing clinic.", TODAY), "conditional")
        self.assertEqual(classify("We bulk bill children under 16.", TODAY), "conditional")
        self.assertEqual(classify("We are a private billing clinic.", TODAY), "private")
        self.assertEqual(classify("Contact reception.", TODAY), "unknown")
        self.assertTrue(future_change("From 01/01/2027", TODAY))
        self.assertFalse(future_change("From 1 November 2026", TODAY))

    def test_only_unambiguous_labelled_amounts(self):
        self.assertEqual(standard_fee("Standard Consult: $105.50 (with a gap fee of $60.45)"), 105.50)
        for text in (
            "Medicare rebate\nStandard appointment: $45",
            "Standard consultation gap $88",
            "Standard consult $90–135",
            "Standard consult $97\nStandard consult $85",
            "Weekend fees\nStandard consult $112",
            "Consultation rebate: $43",
        ):
            self.assertIsNone(standard_fee(text))

    def test_mismatches_unknown_and_multiple_sources(self):
        self.assertEqual(reconcile(False, "unknown", "all"), "unknown")
        self.assertEqual(reconcile(True, "unknown"), "government_only")
        self.assertEqual(reconcile(True, "conditional", "all"), "review")
        self.assertEqual(reconcile(True, "all", "private"), "review")
        self.assertEqual(reconcile(True, "all"), "consistent")
        wrong = {"pages": [(HOME, "Other GP 345 Next St. We bulk bill all patients.", STAMP)]}
        self.assertEqual(analyse(SITE, wrong, TODAY)["state"], "verify_identity")
        policy = INTRO + "We bulk bill all Medicare patients."
        home = (HOME, INTRO + "We are a mixed billing clinic.", STAMP)
        self.assertEqual(
            analyse(SITE, {"pages": [home, (HOME + "fees", policy, STAMP)]}, TODAY)["billing"], "review"
        )
        for path in ["ah-specialists/example/", "doctors/test", "privacy-policy/", "2024/01/12/news/"]:
            self.assertEqual(
                analyse(SITE, {"pages": [(HOME + path, policy, STAMP)]}, TODAY)["billing"], "unknown"
            )

    def test_no_autopublishing_unmatched_or_stale_sources(self):
        result = dict(billing="conditional", date=TODAY.isoformat(), url=HOME + "fees")
        self.assertIsNone(public_item(SITE, result, None, "unknown", TODAY))
        updated = {**SITE, "curated": True}
        self.assertIsNone(public_item(updated, dict(billing="unknown"), None, "all", TODAY))
        entry = public_item(updated, result, None, "unknown", TODAY)
        self.assertEqual(entry["state"], "conditional")
        self.assertNotIn("confirmation", entry)
        old = public_item({**SITE, "slug": "old"}, dict(billing="unknown"), None, "unknown", TODAY)
        self.assertEqual(old["state"], "review")
        self.assertFalse(old["government"])
        self.assertIsNone(
            public_item(
                updated,
                dict(billing="unknown"),
                dict(billing="all", date="2025-01-01", url=HOME + "fees"),
                "unknown",
                TODAY,
            )
        )

    def test_reduced_private_fees_never_create_a_bulk_billing_listing(self):
        row = {**SITE, "curated": True}
        review = {"date": TODAY.isoformat(), "url": row["feesUrl"], "billing": "private"}
        for signal in ("unknown", "conditional", "all", "review"):
            self.assertIsNone(public_item(row, {"billing": signal}, review, "unknown", TODAY))

    def test_hotdoc_requires_exact_id_url_and_check_date(self):
        item = dict(
            key=SITE["key"], hotdocUrl=BOOKING, checkedAt="2026-12-15T01:02:03Z", status="ok", billing="all"
        )
        with TemporaryDirectory() as tmp:
            data = Path(tmp) / "test.json"
            for rows in (
                [item, item],
                [{**item, "status": "blocked"}, item],
                [{**item, "hotdocUrl": BOOKING + "-wrong"}],
                [{**item, "checkedAt": "2026-11-01T01:00:00Z"}],
            ):
                data.write_text(json.dumps(rows))
                with self.assertRaises(ValueError):
                    hotdoc_results(data, {SITE["key"]: BOOKING}, TODAY)
            data.write_text(json.dumps([item]))
            self.assertEqual(hotdoc_results(data, {SITE["key"]: BOOKING}, TODAY), {SITE["key"]: "all"})


class CollectorTests(unittest.TestCase):
    def test_rejects_disallowed_urls_and_local_addresses_before_reading(self):
        self.assertEqual(clean_url(HOME + "fees?session=secret#part"), HOME + "fees")
        for url in [
            "file:///index.html",
            "http://localhost/",
            "http://127.0.0.1/",
            BOOKING,
            "https://a@clinic.example/",
            "https://clinic.example:8443/",
        ]:
            with self.assertRaises(Stop):
                clean_url(url)
        with self.assertRaises(Stop):
            clean_url("https://unrelated.example/", "clinic.example")
        with (
            patch("socket.getaddrinfo", return_value=[(socket.AF_INET, 1, 6, "", ("10.0.0.1", 443))]),
            patch("socket.create_connection") as connect,
        ):
            with self.assertRaises(Stop):
                read_public(HOME, 2048)
            connect.assert_not_called()

    def test_respects_robots_and_skips_credentials_profiles_forms(self):
        rules = Rules("User-agent: *\nDisallow: /private/*\nAllow: /private/ok$\nCrawl-delay: 3")
        self.assertEqual(rules.delay, 3)
        self.assertTrue(rules.allows(HOME + "private/ok"))
        self.assertFalse(rules.allows(HOME + "private/ok/"))
        self.assertFalse(rules.allows(HOME + "private/fees"))
        self.assertIsNone(hotdoc_link(BOOKING, "3162"))
        self.assertEqual(hotdoc_link(BOOKING + "?source=example", "3163"), BOOKING)
        links = [
            "/doctors/name",
            "/ah-specialists/profile",
            "/login",
            "/fees",
            "https://unrelated.example/fees",
            BOOKING,
        ]
        html = "<script>We are a private billing clinic</script>" + "".join(
            f'<a href="{v}">Fees</a>' for v in links
        )

        class Fixture:
            def page(self, url):
                return url, Page(html if url == HOME else "<p>We bulk bill all patients.</p>"), STAMP

        data = collect(Fixture(), {**SITE, "feesUrl": None})
        self.assertEqual([v[0] for v in data["pages"]], [HOME, HOME + "fees"])
        self.assertNotIn("private", data["pages"][0][1])
        self.assertEqual(data["hotdoc"], [BOOKING])
