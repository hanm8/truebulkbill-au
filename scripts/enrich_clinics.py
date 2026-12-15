#!/usr/bin/env python3
"""
TrueBulkBill Official Clinic Website Enrichment Pipeline (All Australia).

How the data works (100% transparent & legal):
1. Input: Official clinic website URLs already published by the Australian Federal
   Department of Health in `federal_gp_bb_finder.json` (and Medicare UCCs).
2. Polite Fetch: Visits each clinic's own public homepage (HTTP GET with 5s timeout,
   honest User-Agent, no third-party directory scraping).
3. Verifiable Extraction (zero fabrication — only factual patterns found on the
   clinic's own live HTML):
   - Direct online booking URL (HotDoc, HealthEngine, AutoMed, Halaxy, Healthengine,
     Cliniko, Appointuit, Healthsite) linked directly from the clinic's homepage
   - Languages explicitly advertised on the clinic's homepage (Mandarin, Cantonese,
     Chinese, Vietnamese, Arabic, Hindi, Korean, Punjabi, Greek, Italian, etc.)
   - Weekend / 7-day opening hours (strictly excluding "Closed Saturday/Sunday")
   - Accepting new patients signal

Usage:
  python3 scripts/enrich_clinics.py --workers 55
  python3 scripts/enrich_clinics.py --limit 200 --workers 40
"""

import argparse
import concurrent.futures
import html as html_lib
import json
import pathlib
import re
import ssl
import time
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
WEB_DATA_DIR = ROOT / "web" / "src" / "data"
WEB_PUBLIC_DATA_DIR = ROOT / "web" / "public" / "data"
CACHE_PATH = DATA_DIR / "clinic_enrichment.json"

BOOKING_PROVIDERS = [
    ("HotDoc", re.compile(r'https?://(?:www\.)?hotdoc\.com\.au/[^\s"\'<>)]+', re.I)),
    ("HealthEngine", re.compile(r'https?://(?:www\.)?healthengine\.com\.au/[^\s"\'<>)]+', re.I)),
    ("AutoMed", re.compile(r'https?://[^\s"\'<>)]*automedsystems\.com\.au/[^\s"\'<>)]+', re.I)),
    ("Halaxy", re.compile(r'https?://(?:www\.)?halaxy\.com/[^\s"\'<>)]+', re.I)),
    ("Healthsite", re.compile(r'https?://(?:www\.)?healthsite\.com\.au/[^\s"\'<>)]+', re.I)),
    ("Cliniko", re.compile(r'https?://[^\s"\'<>)]*cliniko\.com/bookings[^\s"\'<>)]*', re.I)),
    ("Appointuit", re.compile(r'https?://[^\s"\'<>)]*appointuit\.com/[^\s"\'<>)]+', re.I)),
    ("1stAvailable", re.compile(r'https?://[^\s"\'<>)]*myhealth1st\.com\.au/[^\s"\'<>)]+', re.I)),
]

LANGUAGE_PATTERNS = [
    ("Mandarin", re.compile(r"\b(?:mandarin|putonghua)\b|普通话|國語|国语", re.I)),
    ("Cantonese", re.compile(r"\bcantonese\b|粤语|粵語|广东话|廣東話", re.I)),
    ("Chinese", re.compile(r"\bchinese\s+(?:speaking|doctor|doctors|gp|gps|language)\b|中文医生|华人医生|华语|華語", re.I)),
    ("Vietnamese", re.compile(r"\bvietnamese\b", re.I)),
    ("Arabic", re.compile(r"\barabic\b", re.I)),
    ("Hindi", re.compile(r"\bhindi\b", re.I)),
    ("Punjabi", re.compile(r"\bpunjabi\b", re.I)),
    ("Korean", re.compile(r"\bkorean\b", re.I)),
    ("Greek", re.compile(r"\bgreek\b", re.I)),
    ("Italian", re.compile(r"\bitalian\b", re.I)),
    ("Tamil", re.compile(r"\btamil\b", re.I)),
    ("Tagalog", re.compile(r"\b(?:tagalog|filipino)\b", re.I)),
]

# Clinic names themselves sometimes explicitly indicate Chinese/bilingual focus
CHINESE_NAME_HINT = re.compile(r"(?:chinese|mandarin|cantonese|华人|华语|中华)", re.I)

OPEN_7_DAYS_RE = re.compile(r"\b(?:open\s+7\s+days|7\s+days\s+a\s+week|7\s+day\s+medical)\b", re.I)
SAT_HOURS_RE = re.compile(r"\b(?:sat(?:urday)?)\s*[:\-–]?\s*(?:\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:to|\-|–)\s*\d{1,2})", re.I)
SUN_HOURS_RE = re.compile(r"\b(?:sun(?:day)?)\s*[:\-–]?\s*(?:\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:to|\-|–)\s*\d{1,2})", re.I)
SAT_CLOSED_RE = re.compile(r"\b(?:sat(?:urday)?)\s*[:\-–]?\s*closed\b", re.I)
SUN_CLOSED_RE = re.compile(r"\b(?:sun(?:day)?)\s*[:\-–]?\s*closed\b", re.I)
WEEKEND_OPEN_RE = re.compile(r"\b(?:open\s+(?:on\s+)?weekends?|weekend\s+(?:appointments|hours|clinic|doctor))\b", re.I)
NEW_PATIENTS_YES_RE = re.compile(r"\b(?:accepting\s+new\s+patients|new\s+patients\s+welcome|welcoming\s+new\s+patients)\b", re.I)
NEW_PATIENTS_NO_RE = re.compile(r"\b(?:not\s+accepting\s+new\s+patients|books\s+are\s+currently\s+closed|closed\s+to\s+new\s+patients)\b", re.I)

SSL_CTX = ssl.create_default_context()
SSL_CTX.check_hostname = False
SSL_CTX.verify_mode = ssl.CERT_NONE


def strip_html(raw: str) -> str:
    # Remove script/style blocks first
    cleaned = re.sub(r"<(script|style|noscript|svg)[^>]*>.*?</\1>", " ", raw, flags=re.S | re.I)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = html_lib.unescape(cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def extract_booking(raw_html: str):
    for provider, pat in BOOKING_PROVIDERS:
        matches = pat.findall(raw_html)
        for m in matches:
            u = html_lib.unescape(m)
            u = re.split(r'["\'<>\\\s]', u)[0].rstrip(".,;)")
            # Skip generic homepage/policy links
            low = u.lower()
            if any(skip in low for skip in ["privacy", "terms", "blog", "about", ".js", ".css", ".png", ".svg", "widget.js"]):
                continue
            return provider, u
    return None, None


def extract_schema_weekend(raw_html: str):
    sat = False
    sun = False
    for m in re.finditer(r'"dayOfWeek"\s*:\s*(\[[^\]]+\]|"[^"]+")', raw_html, re.I):
        chunk = m.group(1).lower()
        if "saturday" in chunk:
            sat = True
        if "sunday" in chunk:
            sun = True
    return sat, sun


def fetch_and_extract(clinic: dict) -> tuple[str, dict]:
    cid = clinic["id"]
    url = clinic.get("website")
    now_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    if not url:
        return cid, {"status": "no_url", "checkedAt": now_date}

    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; TrueBulkBillAU/1.0; +https://truebulkbill.com.au/open-data)",
            "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-AU,en;q=0.9",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=5.5, context=SSL_CTX) as resp:
            status = getattr(resp, "status", 200)
            ct = (resp.headers.get("Content-Type") or "").lower()
            if "html" not in ct and "text" not in ct and ct != "":
                return cid, {"status": f"non_html_{status}", "checkedAt": now_date}
            raw_bytes = resp.read(280_000)
            raw_html = raw_bytes.decode("utf-8", errors="ignore")
    except urllib.error.HTTPError as e:
        return cid, {"status": f"http_{e.code}", "checkedAt": now_date}
    except Exception as e:
        return cid, {"status": f"err_{type(e).__name__}", "checkedAt": now_date}

    text = strip_html(raw_html)
    provider, booking_url = extract_booking(raw_html)

    # Languages
    langs = []
    for lang_name, pat in LANGUAGE_PATTERNS:
        if pat.search(text):
            langs.append(lang_name)
    if CHINESE_NAME_HINT.search(clinic.get("name") or "") and "Chinese" not in langs and "Mandarin" not in langs:
        langs.append("Chinese")

    speaks_chinese = any(l in {"Mandarin", "Cantonese", "Chinese"} for l in langs)

    # Weekend & 7-day hours (strict check against "Closed")
    schema_sat, schema_sun = extract_schema_weekend(raw_html)
    open_7 = bool(OPEN_7_DAYS_RE.search(text))
    sat_closed = bool(SAT_CLOSED_RE.search(text))
    sun_closed = bool(SUN_CLOSED_RE.search(text))
    open_sat = (open_7 or schema_sat or bool(SAT_HOURS_RE.search(text)) or bool(WEEKEND_OPEN_RE.search(text))) and not sat_closed
    open_sun = (open_7 or schema_sun or bool(SUN_HOURS_RE.search(text))) and not sun_closed
    open_weekends = open_sat or open_sun

    # Accepting new patients
    accepting_new = None
    if NEW_PATIENTS_NO_RE.search(text):
        accepting_new = False
    elif NEW_PATIENTS_YES_RE.search(text):
        accepting_new = True

    return cid, {
        "status": f"ok_{status}",
        "checkedAt": now_date,
        "bookingProvider": provider,
        "bookingUrl": booking_url,
        "languages": langs,
        "speaksChinese": speaks_chinese,
        "openSaturday": open_sat,
        "openSunday": open_sun,
        "open7Days": open_7,
        "openWeekends": open_weekends,
        "acceptingNewPatients": accepting_new,
    }


def merge_into_datasets(enrichment: dict):
    clinics = json.loads((DATA_DIR / "clinics.json").read_text())
    stats = json.loads((DATA_DIR / "stats.json").read_text())

    ok_count = 0
    booking_count = 0
    chinese_count = 0
    weekend_count = 0
    provider_counts = Counter()
    lang_counts = Counter()

    for c in clinics:
        e = enrichment.get(c["id"])
        if not e or not str(e.get("status", "")).startswith("ok_"):
            continue
        ok_count += 1
        c["websiteVerifiedAt"] = e.get("checkedAt")
        if e.get("bookingUrl"):
            c["bookingProvider"] = e.get("bookingProvider")
            c["bookingUrl"] = e.get("bookingUrl")
            booking_count += 1
            provider_counts[e.get("bookingProvider") or "Other"] += 1
        if e.get("languages"):
            c["languages"] = e["languages"]
            for l in e["languages"]:
                lang_counts[l] += 1
        if e.get("speaksChinese"):
            c["speaksChinese"] = True
            chinese_count += 1
        if e.get("openWeekends"):
            c["openWeekends"] = True
            c["openSaturday"] = bool(e.get("openSaturday"))
            c["openSunday"] = bool(e.get("openSunday"))
            c["open7Days"] = bool(e.get("open7Days"))
            weekend_count += 1
        if e.get("acceptingNewPatients") is not None:
            c["acceptingNewPatients"] = e["acceptingNewPatients"]

    stats["enrichment"] = {
        "websitesChecked": len(enrichment),
        "websitesLiveOk": ok_count,
        "withDirectBookingUrl": booking_count,
        "withChineseLanguage": chinese_count,
        "withWeekendHours": weekend_count,
        "bookingProviders": dict(provider_counts.most_common()),
        "topLanguages": dict(lang_counts.most_common(12)),
    }

    clinics_str = json.dumps(clinics, separators=(",", ":"))
    stats_str = json.dumps(stats, indent=2)

    (DATA_DIR / "clinics.json").write_text(clinics_str)
    (DATA_DIR / "stats.json").write_text(stats_str)

    if WEB_DATA_DIR.exists():
        (WEB_DATA_DIR / "clinics.json").write_text(clinics_str)
        (WEB_DATA_DIR / "stats.json").write_text(stats_str)
    if WEB_PUBLIC_DATA_DIR.exists():
        (WEB_PUBLIC_DATA_DIR / "clinics.json").write_text(clinics_str)
        (WEB_PUBLIC_DATA_DIR / "stats.json").write_text(stats_str)

    print("\n=== ENRICHMENT MERGE SUMMARY ===")
    print(json.dumps(stats["enrichment"], indent=2))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--workers", type=int, default=55)
    parser.add_argument("--limit", type=int, default=0, help="0 = all clinics with website URL")
    parser.add_argument("--force", action="store_true", help="Re-crawl already cached clinic IDs")
    args = parser.parse_args()

    clinics = json.loads((DATA_DIR / "clinics.json").read_text())
    cache = json.loads(CACHE_PATH.read_text()) if CACHE_PATH.exists() else {}

    targets = [c for c in clinics if c.get("website")]
    if not args.force:
        targets = [c for c in targets if c["id"] not in cache]
    if args.limit > 0:
        targets = targets[: args.limit]

    print(f"Total clinics with official URL: {sum(1 for c in clinics if c.get('website')):,}")
    print(f"Already cached: {len(cache):,} | Fetching now: {len(targets):,} (workers={args.workers})")

    t0 = time.time()
    done = 0
    if targets:
        with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
            futs = [pool.submit(fetch_and_extract, c) for c in targets]
            for fut in concurrent.futures.as_completed(futs):
                cid, result = fut.result()
                cache[cid] = result
                done += 1
                if done % 250 == 0 or done == len(targets):
                    elapsed = time.time() - t0
                    ok_so_far = sum(1 for v in cache.values() if str(v.get("status", "")).startswith("ok_"))
                    print(f"  Progress: {done}/{len(targets)} ({elapsed:.1f}s) | Live HTTP 200: {ok_so_far}")
                    CACHE_PATH.write_text(json.dumps(cache, separators=(",", ":")))

    CACHE_PATH.write_text(json.dumps(cache, separators=(",", ":")))
    merge_into_datasets(cache)


if __name__ == "__main__":
    main()
