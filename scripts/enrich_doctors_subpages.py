#!/usr/bin/env python3
"""
Pass 2 Enrichment: Follows each live clinic's own internal `/doctors` or `/our-team`
subpage link (discovered from the clinic's homepage) to extract advertised doctor
languages (Mandarin, Cantonese, Vietnamese, Hindi, Arabic, etc.) and direct
HotDoc/HealthEngine booking links that clinics typically keep on their Team page.
"""

import concurrent.futures
import json
import pathlib
import re
import ssl
import time
import urllib.parse
import urllib.request

from enrich_clinics import (
    CACHE_PATH,
    DATA_DIR,
    LANGUAGE_PATTERNS,
    SSL_CTX,
    extract_booking,
    merge_into_datasets,
    strip_html,
)

TEAM_LINK_RE = re.compile(
    r'href=["\']([^"\']*(?:doctor|our-team|team|practitioner|clinician|our-gps|staff|about-us)[^"\']*)["\']',
    re.I,
)


def fetch_html(url: str, timeout: float = 4.5) -> str | None:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; TrueBulkBillAU/1.0; +https://truebulkbill.com.au/open-data)",
            "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
            ct = (resp.headers.get("Content-Type") or "").lower()
            if "html" not in ct and ct != "":
                return None
            return resp.read(250_000).decode("utf-8", errors="ignore")
    except Exception:
        return None


def enrich_team_subpage(clinic: dict, prev: dict) -> tuple[str, dict]:
    cid = clinic["id"]
    base_url = clinic.get("website")
    if not base_url:
        return cid, prev

    home_html = fetch_html(base_url, timeout=4.0)
    if not home_html:
        return cid, prev

    base_host = urllib.parse.urlparse(base_url).netloc.lower()
    team_url = None
    for m in TEAM_LINK_RE.findall(home_html):
        if m.startswith(("mailto:", "tel:", "javascript:", "#")):
            continue
        full = urllib.parse.urljoin(base_url, m)
        p = urllib.parse.urlparse(full)
        if p.scheme in {"http", "https"} and p.netloc.lower() == base_host and full.rstrip("/") != base_url.rstrip("/"):
            low = p.path.lower()
            if any(bad in low for bad in [".pdf", ".jpg", ".png", "wp-content", "privacy", "contact", "blog", "news"]):
                continue
            team_url = full
            break

    if not team_url:
        return cid, prev

    sub_html = fetch_html(team_url, timeout=4.5)
    if not sub_html:
        return cid, prev

    text = strip_html(sub_html)
    langs = list(prev.get("languages") or [])
    for lang_name, pat in LANGUAGE_PATTERNS:
        if lang_name not in langs and pat.search(text):
            langs.append(lang_name)

    updated = dict(prev)
    updated["languages"] = langs
    updated["speaksChinese"] = any(l in {"Mandarin", "Cantonese", "Chinese"} for l in langs)
    updated["teamPageChecked"] = team_url

    if not updated.get("bookingUrl"):
        prov, burl = extract_booking(sub_html)
        if burl:
            updated["bookingProvider"] = prov
            updated["bookingUrl"] = burl

    return cid, updated


def main():
    clinics = json.loads((DATA_DIR / "clinics.json").read_text())
    cache = json.loads(CACHE_PATH.read_text())

    # Target live clinics that don't yet have Chinese language or don't yet have languages/booking
    targets = []
    for c in clinics:
        e = cache.get(c["id"])
        if not e or not str(e.get("status", "")).startswith("ok_"):
            continue
        if e.get("teamPageChecked"):
            continue
        if not e.get("languages") or not e.get("bookingUrl"):
            targets.append((c, e))

    print(f"Pass 2 (/doctors & /our-team subpages): targeting {len(targets):,} live AU clinics...")
    t0 = time.time()
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=65) as pool:
        futs = [pool.submit(enrich_team_subpage, c, e) for c, e in targets]
        for fut in concurrent.futures.as_completed(futs):
            cid, upd = fut.result()
            cache[cid] = upd
            done += 1
            if done % 300 == 0 or done == len(targets):
                zh_now = sum(1 for v in cache.values() if v.get("speaksChinese"))
                bk_now = sum(1 for v in cache.values() if v.get("bookingUrl"))
                print(f"  Pass 2 progress: {done}/{len(targets)} ({time.time()-t0:.1f}s) | Chinese={zh_now} | Booking={bk_now}")
                CACHE_PATH.write_text(json.dumps(cache, separators=(",", ":")))

    CACHE_PATH.write_text(json.dumps(cache, separators=(",", ":")))
    merge_into_datasets(cache)


if __name__ == "__main__":
    main()
