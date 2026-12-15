#!/usr/bin/env python3
"""Refresh the Greater Melbourne GP fee cross-check outside the request path."""

import argparse
import csv
import hashlib
import json
import os
import subprocess
from collections import Counter
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlsplit

from gp_fees.billing import MEL, UNKNOWN, analyse, reconcile
from gp_fees.catalog import HERE, ROOT, WEB, catalogue, read, write_json
from gp_fees.fetch import Fetcher, collect_all, hotdoc_link
from gp_fees.region import download
from gp_fees.review import reviewed_policy, write_report

FINDER = "https://healthgovau.github.io/public-data/healthdirect/gp-bb-finder.json"
DAYS = 45


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def fresh(stamp, today, days=DAYS):
    return 0 <= (today - date.fromisoformat(stamp)).days < days


def base_feed(cache, offline, today):
    feed = cache / "gp-finder.json"
    dated = cache / "gp-finder.date"
    if not offline:
        tmp = feed.with_suffix(".download")
        subprocess.run(
            ["curl", "-fsS", "--max-time", "50", "--max-filesize", "5000000", FINDER, "-o", str(tmp)],
            check=True,
        )
        data = json.loads(read(tmp))
        if not isinstance(data, dict) or len(data.get("features", [])) < 2000:
            raise ValueError("The GP finder download was incomplete")
        tmp.replace(feed)
        dated.write_text(today.isoformat())
    if not dated.exists() or not fresh(read(dated).strip(), today, 3):
        raise ValueError("A recent GP finder download is required for the comparison")
    return feed, read(dated).strip()


def collect_sites(rows, cache, offline, workers, today):
    saved = cache / "observations"
    saved.mkdir(exist_ok=True)
    todo, results = [], {}
    for c in rows:
        file = saved / (c["key"] + ".json")
        fingerprint = digest([c["website"], c.get("feesUrl")])
        if not c["website"]:
            results[c["key"]] = {"state": "no_site", "pages": []}
        elif (
            file.exists()
            and (record := json.loads(read(file)))["fingerprint"] == fingerprint
            and fresh(record["day"], today, 1)
        ):
            results[c["key"]] = record["result"]
        elif offline:
            raise ValueError("Incomplete snapshot. Refresh online before using --offline.")
        else:
            todo.append(c)
    for i, (c, result) in enumerate(collect_all(todo, Fetcher(cache / "cache"), workers)):
        results[c["key"]] = result
        write_json(
            saved / (c["key"] + ".json"),
            {
                "fingerprint": digest([c["website"], c.get("feesUrl")]),
                "day": today.isoformat(),
                "result": result,
            },
        )
        if (i + 1) % 50 == 0:
            print(f"Read attempts {i + 1}/{len(todo)}", flush=True)
    return results


def eligible_booking(c, result):
    links = set(result.get("hotdoc", []))
    if c["hotdocUrl"]:
        links.add(c["hotdocUrl"])
    if len(links) != 1:
        return None
    return hotdoc_link(links.pop(), c["postcode"])


def hotdoc_results(path, index, today):
    result = {}
    if path is None:
        return result
    seen = set()
    for item in json.loads(read(path)):
        key = item["key"]
        if key in seen or key not in index or item["hotdocUrl"] != index[key]:
            raise ValueError("Unexpected or duplicate booking page")
        seen.add(key)
        stamp = (
            datetime.fromisoformat(item["checkedAt"].replace("Z", "+00:00"))
            .astimezone(MEL)
            .date()
            .isoformat()
        )
        if not fresh(stamp, today, 14):
            raise ValueError("Stale booking audit")
        if item["status"] == "ok" and item["billing"] in ("all", "private", "conditional"):
            result[key] = item["billing"]
    return result


def audit_state(government, site_signal, manual, booking):
    if manual and (manual.get("discrepancy") or site_signal not in (UNKNOWN, manual["billing"])):
        return "review", True
    return reconcile(government, manual["billing"] if manual else site_signal, booking), False


def public_item(c, site, manual, booking, today):
    # A signed-off edit by a directory operator is still NOT a practice confirmation.
    manual = manual if manual and fresh(manual["date"], today) else None
    if manual and manual["url"] != (c.get("feesUrl") or c.get("website")):
        raise ValueError("Recheck the clinic's published fee link before using the review")
    site_signal = site["billing"]
    state, manual_conflict = audit_state(c["government"], site_signal, manual, booking)
    # Never present a booking-only observation as the clinic's published policy.
    if not c["government"] and not c["slug"] and site_signal == UNKNOWN and not manual:
        return None
    # Do not publish GA candidates merely because a URL exists. Only hand matched
    # current GP locations with a published billing option can join the directory.
    if not c["slug"] and (
        not c["name"]
        or not c["suburb"]
        or not c["postcode"]
        or not c["curated"]
        or (not manual and (state not in ("clinic_only", "conditional") or c["needsReview"]))
    ):
        return None
    if not c["slug"] and (
        state in ("private", UNKNOWN) or (manual and manual["billing"] not in ("all", "conditional"))
    ):
        return None
    # If a previous official listing vanishes and there is no fee evidence, flag it.
    if c["slug"] and not c["government"]:
        state = "review"
    url = manual["url"] if manual else site.get("url")
    checked = manual["date"] if manual else site.get("date")
    if url and (not url.startswith("https://") or urlsplit(url).username or not fresh(checked, today)):
        url, checked, state = None, None, "review"
    if not c["slug"] and (not url or not checked):
        return None
    # A generic mixed-billing signal does not say who actually qualifies.
    if state == "conditional" and not manual:
        state = "review"
    prefill = {}
    if manual:
        prefill = {
            f: manual[f]
            for f in ("childUnder", "pension", "healthCare", "dva", "selectedDoctors", "weekdaysOnly")
            if f in manual
        }
        prefill["billing"] = manual["billing"] if not manual_conflict else UNKNOWN
        if manual_conflict:
            prefill = {}
    elif state == "consistent":
        prefill = {"billing": "all"}
    entry = {
        k: c.get(k)
        for k in ("key", "name", "address", "postcode", "suburb", "phone", "website", "slug", "government")
    }
    entry.update({"state": state, "prefill": prefill})
    # A Gold Card rule is narrower than the clinic form's general DVA checkbox.
    if manual and manual.get("dvaGold") and not manual_conflict:
        entry["dvaGold"] = True
    if c["aliasSlugs"]:
        entry["aliases"] = c["aliasSlugs"]
    if not c["slug"]:
        entry.update({k: c[k] for k in ["lat", "lng"]})
        entry["name"] = (manual or {}).get("name", c["name"])
        entry["address"] = entry["address"].removesuffix(" Australia").replace(" Vic ", " VIC ")
        entry["slug"] = "-".join(
            (
                "".join(
                    x if x.isalnum() else " "
                    for x in (entry["name"] + " " + c["suburb"] + " " + c["postcode"]).lower()
                )
            ).split()
        )
        entry["additional"] = True
    if manual and c.get("bookingUrl") and c["curated"] and hotdoc_link(c["bookingUrl"], c["postcode"]):
        entry["bookingUrl"] = c["bookingUrl"]
    if manual and (not manual_conflict or manual.get("discrepancy")):
        entry["policy"] = reviewed_policy(manual)
        if manual.get("hoursSource"):
            source = urlsplit(manual["hoursSource"])
            days = {key: manual[key] for key in ("sat", "sun") if key in manual}
            if source.scheme != "https" or source.username or not source.hostname or not days:
                raise ValueError("Missing opening-hours source or day")
            if any(rule not in {"open", "closed", "listed", "paid"} for rule in days.values()):
                raise ValueError("Invalid appointment-day rule")
            if "listed" in days.values() and manual["billing"] != "all":
                raise ValueError("Opening hours are not a bulk billing rule")
            entry["hours"] = {**days, "hoursSource": manual["hoursSource"]}
    if url:
        entry["feeUrl"], entry["checkedAt"] = url, checked
    return {k: v for k, v in entry.items() if v is not None}


def export(rows, results, cache, day, today, hotdoc, publish):
    reviewed = json.loads(read(HERE / "reviewed.json"))
    for policy in reviewed.values():
        checked_policy = reviewed_policy(policy)
        policy["note"], policy["zh"] = checked_policy["en"], checked_policy["zh"]
    links = {c["key"]: u for c in rows if c["name"] and (u := eligible_booking(c, results[c["key"]]))}
    index = {r["key"]: r for r in rows}
    for link, n in Counter(links.values()).items():
        if n > 1:
            links = {k: u for k, u in links.items() if u != link}
    queue = [
        {
            **{k: index[key][k] for k in ("key", "name", "address", "postcode", "phone")},
            "name": reviewed.get(key, {}).get("name", index[key]["name"]),
            "hotdocUrl": url,
        }
        for key, url in links.items()
        if index[key]["address"]
    ]
    write_json(cache / "hotdoc-input.json", queue)
    authorized = hotdoc_results(hotdoc, links, today)
    audit, practices = [], []
    for c in rows:
        key = c["key"]
        observed = results[key]
        site = analyse(c, observed, today)
        booking = authorized.get(key, UNKNOWN)
        manual = reviewed.get(key)
        if manual and not fresh(manual["date"], today):
            manual = None
        entry = public_item(c, site, manual, booking, today)
        comparison, _ = audit_state(c["government"], site["billing"], manual, booking)
        if entry:
            practices.append(entry)
        audit.append(
            {
                **{
                    k: c.get(k)
                    for k in (
                        "key",
                        "name",
                        "address",
                        "postcode",
                        "suburb",
                        "website",
                        "government",
                        "gaId",
                        "needsReview",
                    )
                },
                "fetch": observed["state"],
                "interpretation": site["state"],
                "webPolicy": site["billing"],
                "standardFeeCandidate": site.get("standardFeeCandidate"),
                "standardFeeSource": site.get("standardFeeSource"),
                "feeUrl": manual["url"] if manual else site.get("url"),
                "reviewedPolicy": manual["billing"] if manual else None,
                "reviewedOn": manual["date"] if manual else None,
                "reviewNote": manual["note"] if manual else None,
                "reviewNoteZh": manual["zh"] if manual else None,
                "evidence": site.get("evidence", []),
                "errors": observed.get("errors", []),
                "hotdocUrl": links.get(key),
                "hotdoc": booking,
                "manualReview": bool(manual),
                "comparison": entry["state"] if entry else comparison,
                "inDirectory": bool(entry),
            }
        )
    stats = {
        "governmentAsOf": day,
        "candidateRecords": len(rows),
        "ga": sum(bool(r["gaId"]) for r in rows),
        "government": sum(bool(r["government"]) for r in rows),
        "websites": sum(bool(r["website"]) for r in rows),
        "webPagesRead": sum(r["fetch"] == "read" for r in audit),
        "webPolicy": dict(Counter(r["webPolicy"] for r in audit)),
        "standardFeeCandidates": sum(r["standardFeeCandidate"] is not None for r in audit),
        "hotdocLinks": len(links),
        "hotdocPolicies": len(authorized),
        "publishedStates": dict(Counter(r["state"] for r in practices)),
        "additional": sum(bool(r.get("additional")) for r in practices),
    }
    print(json.dumps(stats, ensure_ascii=False, indent=2))
    write_json(cache / "audit.json", audit)
    write_json(cache / "summary.json", stats)
    with (cache / "review.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(
            f, fieldnames=[k for k in audit[0] if k not in ("evidence", "errors")], extrasaction="ignore"
        )
        writer.writeheader()
        for row in audit:
            writer.writerow(
                {
                    k: ("'" + v if isinstance(v, str) and v.lstrip().startswith(("=", "@", "-", "+")) else v)
                    for k, v in row.items()
                }
            )
    output = {"governmentAsOf": day, "practices": practices}
    write_json(cache / "gp-fees.json", output)
    write_report(cache, audit, output)
    if publish:
        if (
            stats["government"] < 450
            or stats["ga"] < 900
            or stats["webPagesRead"] < max(100, stats["websites"] * 0.3)
        ):
            raise ValueError("Insufficient government or clinic coverage. Previous release retained.")
        slugs = [s for r in practices for s in [r["slug"], *r.get("aliases", [])]]
        if len(slugs) != len(set(slugs)) or not all(r["name"] and r["address"] for r in practices):
            raise ValueError("Duplicate or incomplete records")
        # One physical line per clinic makes routine refreshes reviewable.
        encoded = ",\n".join(
            "    " + json.dumps(r, ensure_ascii=False, allow_nan=False, sort_keys=True) for r in practices
        )
        tmp = WEB / "gp-fees.json.part"
        tmp.write_text(
            '{\n  "governmentAsOf": ' + json.dumps(day) + ',\n  "practices": [\n' + encoded + "\n  ]\n}\n",
            encoding="utf-8",
        )
        tmp.replace(WEB / "gp-fees.json")
    return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=ROOT / ".fee-audit")
    parser.add_argument("--workers", type=int, default=10)
    parser.add_argument(
        "--offline", action="store_true", help="Only replay complete same-day local observations"
    )
    parser.add_argument("--hotdoc-results", type=Path, help="Approved, identity-checked HotDoc signal file")
    parser.add_argument(
        "--publish", action="store_true", help="Update the local web data snapshot, does not deploy"
    )
    args = parser.parse_args()
    cache = args.cache.resolve()
    if WEB in cache.parents or cache == WEB:
        raise ValueError("Keep private crawl caches outside the web bundle")
    os.umask(0o077)
    cache.mkdir(parents=True, exist_ok=True)
    today = datetime.now(MEL).date()
    if not args.offline and not all(
        (cache / file).exists() for file in ("greater-melbourne.geojson", "ga-149331.csv")
    ):
        download(cache)
    feed, day = base_feed(cache, args.offline, today)
    rows = catalogue(cache, feed)
    results = collect_sites(rows, cache, args.offline, args.workers, today)
    export(rows, results, cache, day, today, args.hotdoc_results, args.publish)


if __name__ == "__main__":
    main()
