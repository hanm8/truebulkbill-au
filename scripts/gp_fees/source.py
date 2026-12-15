"""Conservative reconciliation of Greater Melbourne GP source records."""

import csv
import hashlib
import json
import re
import unicodedata
from collections import defaultdict
from difflib import SequenceMatcher
from pathlib import Path

try:
    from .region import Region, coordinate
except ImportError:
    from region import Region, coordinate


def clean(value):
    if value is None:
        return None
    return str(value).strip() or None


def norm(value):
    s = unicodedata.normalize("NFKD", str(value or "")).encode("ascii", "ignore").decode().lower()
    return " ".join(re.findall(r"[a-z0-9]+", s))


def address_norm(value):
    s = norm(value)
    s = re.sub(r"\b(vic|victoria)\s+\d{4}(?:\s+australia)?$", "", s).strip()
    s = re.sub(r"\s+australia$", "", s).strip()
    words = {
        "street": "st",
        "road": "rd",
        "avenue": "ave",
        "highway": "hwy",
        "parade": "pde",
        "drive": "dr",
        "court": "ct",
        "boulevard": "blvd",
        "lane": "ln",
    }
    return " ".join(words.get(w, w) for w in s.split())


def postcode(address, supplied=None):
    if clean(supplied):
        return clean(supplied).zfill(4)
    m = re.search(r"\b(?:VIC|Victoria)\s+(\d{4})\b", str(address or ""), re.I)
    return m.group(1) if m else None


def suburb(address):
    m = re.search(r"\b(?:VIC|Victoria)\s+\d{4}\b", str(address or ""), re.I)
    if not m:
        return None
    # Raw finder addresses lack a separate suburb field. Keep this unknown
    # unless an authoritative suburb field is available from another source.
    return None


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def record(
    name,
    address,
    sub,
    pc,
    lat,
    lng,
    website=None,
    phone=None,
    booking=None,
    slug=None,
    government=False,
    ga_id=None,
):
    return dict(
        name=clean(name),
        address=clean(address),
        suburb=clean(sub),
        postcode=postcode(address, pc),
        lat=coordinate(lat),
        lng=coordinate(lng),
        website=clean(website),
        phone=clean(phone),
        bookingUrl=clean(booking),
        slug=clean(slug),
        government=government,
        gaId=clean(ga_id),
    )


def identity(r):
    return norm(r["name"]), address_norm(r["address"]), r["postcode"]


def close(a, b):
    if None in (a["lat"], a["lng"], b["lat"], b["lng"]):
        return True
    # Conservative rectangular tolerance of roughly 120 m in Melbourne.
    return abs(a["lat"] - b["lat"]) <= 0.001 and abs(a["lng"] - b["lng"]) <= 0.0013


def load_candidates(
    boundary_path: Path, ga_csv_path: Path, gp_json_path: Path, clinics_json_path: Path
) -> list[dict]:
    region = Region(boundary_path)
    source_rows = []
    with Path(ga_csv_path).open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            if row.get("STATE", "").upper() != "VIC" or row.get("GA_CLASS") != "GP":
                continue
            if row.get("NHSD_SERVICE_TYPE") != "General practice service":
                continue
            if row.get("OPERATIONALSTATUS", "").lower() != "active":
                continue
            r = record(
                row.get("ORGANISATION_NAME"),
                row.get("ADDRESS"),
                row.get("SUBURB"),
                row.get("POSTCODE"),
                row.get("LATITUDE"),
                row.get("LONGITUDE"),
                ga_id=row.get("NHSD_SERVICE_ID") or row.get("OBJECTID"),
            )
            if region.contains(r["lng"], r["lat"]):
                source_rows.append(r)
    gp = read_json(gp_json_path)
    for row in gp.get("features", []) if isinstance(gp, dict) else gp:
        if str(row.get("state", "")).upper() != "VIC":
            continue
        r = record(
            row.get("name"),
            row.get("address"),
            row.get("suburb"),
            row.get("postcode"),
            row.get("lat"),
            row.get("lng"),
            row.get("url"),
            row.get("phone"),
            row.get("bookingUrl"),
            government=True,
        )
        if region.contains(r["lng"], r["lat"]):
            source_rows.append(r)
    for row in read_json(clinics_json_path):
        if row.get("category") != "gp" or str(row.get("state", "")).upper() != "VIC":
            continue
        r = record(
            row.get("name"),
            row.get("address"),
            row.get("suburb"),
            row.get("postcode"),
            row.get("lat"),
            row.get("lng"),
            row.get("website"),
            row.get("phone"),
            row.get("bookingUrl"),
            row.get("slug"),
        )
        if region.contains(r["lng"], r["lat"]):
            source_rows.append(r)

    result, by_identity, by_address, by_name = [], {}, defaultdict(list), defaultdict(list)
    by_cell = defaultdict(list)
    for r in source_rows:
        name, addr, pc = ident = identity(r)
        # Require both a name and a street address before merging.
        idx = by_identity.get(ident) if name and addr and pc else None
        if idx is not None and close(result[idx], r):
            target = result[idx]
            for field in ("suburb", "website", "phone", "bookingUrl", "slug", "gaId"):
                if not target[field] and r[field]:
                    target[field] = r[field]
            if r["slug"] and r["slug"] != target["slug"] and r["slug"] not in target["aliasSlugs"]:
                target["aliasSlugs"].append(r["slug"])
            target["government"] = target["government"] or r["government"]
            continue
        review = set()
        if addr and pc:
            review.update(by_address[(addr, pc)])
        if name and pc:
            review.update(by_name[(name, pc)])
        cell = (int(r["lat"] * 100), int(r["lng"] * 100))
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                for j in by_cell[(cell[0] + dy, cell[1] + dx)]:
                    other = result[j]
                    other_name = norm(other["name"])
                    if (
                        close(other, r)
                        and name
                        and other_name
                        and SequenceMatcher(None, name, other_name).ratio() >= 0.75
                    ):
                        review.add(j)
        # Approximate matches are exposed for review and never merged.
        r["needsReview"] = bool(review)
        for j in review:
            result[j]["needsReview"] = True
        seed = "|".join((name, addr, pc or "", str(r["lat"]), str(r["lng"])))
        # Coordinates disambiguate nameless or incomplete source records.
        if name and addr and pc:
            seed = "|".join((name, addr, pc))
        key = hashlib.sha256(seed.encode()).hexdigest()[:20]
        if any(result[i]["key"] == key for i in review):
            key = hashlib.sha256((seed + "|" + str(r["lat"]) + "|" + str(r["lng"])).encode()).hexdigest()[:20]
        r["key"] = key
        r["aliasSlugs"] = []
        idx = len(result)
        result.append(r)
        by_cell[cell].append(idx)
        if name and addr and pc:
            by_identity[ident] = idx
        if addr and pc:
            by_address[(addr, pc)].append(idx)
        if name and pc:
            by_name[(name, pc)].append(idx)
    return sorted(result, key=lambda r: r["key"])
