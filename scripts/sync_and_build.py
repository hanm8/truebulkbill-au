#!/usr/bin/env python3
"""
TrueBulkBill Official Open-Data Sync & Normalization Pipeline.

Pulls 100% official Australian Federal Department of Health public datasets:
1. GP Bulk Billing Practice Finder (healthgovau.github.io/public-data/healthdirect/gp-bb-finder.json)
2. Medicare Urgent Care Clinics (Dept of Health ArcGIS FeatureServer)
3. Medicare-Eligible MRI Unit Locations (Dept of Health ArcGIS FeatureServer)
4. Medicare-Eligible PET Unit Locations (Dept of Health ArcGIS FeatureServer)
5. Endometriosis & Pelvic Pain Clinics (Dept of Health ArcGIS FeatureServer)
6. Perinatal / Medicare Mental Health Centres (Dept of Health ArcGIS FeatureServer)
7. Australian Postcodes & Suburbs Geo-Master (matthewproctor/australianpostcodes)

Usage:
  python3 scripts/sync_and_build.py            # build from cached raw JSON in data/
  python3 scripts/sync_and_build.py --refresh  # fetch latest live federal feeds first
"""

import argparse
import json
import math
import pathlib
import re
import ssl
import sys
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

OFFICIAL_FEEDS = {
    "federal_gp_bb_finder.json": "https://healthgovau.github.io/public-data/healthdirect/gp-bb-finder.json",
    "federal_medicare_uccs.json": "https://services5.arcgis.com/OvOcYIrJnM97ABBA/ArcGIS/rest/services/Medicare_Urgent_Care_Clinics/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&f=pjson",
    "federal_mri_units.json": "https://services5.arcgis.com/OvOcYIrJnM97ABBA/ArcGIS/rest/services/MRI_Unit_Locations/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&f=pjson",
    "federal_pet_units.json": "https://services5.arcgis.com/OvOcYIrJnM97ABBA/ArcGIS/rest/services/PET_Unit_Locations/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&f=pjson",
    "federal_endo_clinics.json": "https://services5.arcgis.com/OvOcYIrJnM97ABBA/ArcGIS/rest/services/Endometriosis_and_Pelvic_Pain_Clinics/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&f=pjson",
    "federal_mental_health.json": "https://services5.arcgis.com/OvOcYIrJnM97ABBA/ArcGIS/rest/services/Perinatal_Mental_Health_Centres/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&f=pjson",
}

STATE_NAME_TO_CODE = {
    "VICTORIA": "VIC",
    "NEW SOUTH WALES": "NSW",
    "QUEENSLAND": "QLD",
    "WESTERN AUSTRALIA": "WA",
    "SOUTH AUSTRALIA": "SA",
    "TASMANIA": "TAS",
    "AUSTRALIAN CAPITAL TERRITORY": "ACT",
    "NORTHERN TERRITORY": "NT",
    "VIC": "VIC",
    "NSW": "NSW",
    "QLD": "QLD",
    "WA": "WA",
    "SA": "SA",
    "TAS": "TAS",
    "ACT": "ACT",
    "NT": "NT",
}

STATE_FULL_NAMES = {
    "VIC": "Victoria",
    "NSW": "New South Wales",
    "QLD": "Queensland",
    "WA": "Western Australia",
    "SA": "South Australia",
    "TAS": "Tasmania",
    "ACT": "Australian Capital Territory",
    "NT": "Northern Territory",
}

KEEP_UPPER = {"NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT", "GP", "MRI", "PET", "CT", "CBD", "PHC", "UCC", "PO", "PTY", "LTD", "ABN", "IVF", "ENT", "BUPA"}


def refresh_feeds():
    ctx = ssl.create_default_context()
    for fname, url in OFFICIAL_FEEDS.items():
        print(f"Fetching {fname} ...")
        req = urllib.request.Request(url, headers={"User-Agent": "TrueBulkBill-OpenData-Sync/1.0"})
        with urllib.request.urlopen(req, timeout=25, context=ctx) as resp:
            (DATA_DIR / fname).write_bytes(resp.read())


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")
    return re.sub(r"-{2,}", "-", s)


def smart_title(text: str) -> str:
    if not text:
        return ""
    s = re.sub(r"\s+", " ", text.strip())
    # Only re-case if mostly uppercase
    letters = [c for c in s if c.isalpha()]
    if letters and sum(1 for c in letters if c.isupper()) / len(letters) > 0.72:
        words = s.split(" ")
        out = []
        for w in words:
            clean = re.sub(r"[^A-Za-z]", "", w).upper()
            if clean in KEEP_UPPER:
                out.append(w.upper())
            elif re.match(r"^\d+[A-Z]$", w):
                out.append(w)
            else:
                out.append(w.capitalize())
        return " ".join(out)
    return s


def normalize_phone(phone: str | None) -> str | None:
    if not phone:
        return None
    digits = re.sub(r"\D", "", str(phone))
    if len(digits) == 10 and digits.startswith(("02", "03", "07", "08")):
        return f"({digits[:2]}) {digits[2:6]} {digits[6:]}"
    if len(digits) == 10 and digits.startswith("04"):
        return f"{digits[:4]} {digits[4:7]} {digits[7:]}"
    if len(digits) == 10 and digits.startswith(("1300", "1800")):
        return f"{digits[:4]} {digits[4:7]} {digits[7:]}"
    return phone.strip() or None


def normalize_url(url: str | None) -> str | None:
    if not url:
        return None
    u = str(url).strip()
    if not u or u.lower() in {"none", "null", "n/a", "tbc"}:
        return None
    if not u.startswith(("http://", "https://")):
        u = "https://" + u
    return u


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def load_postcodes():
    raw = json.loads((DATA_DIR / "australian_postcodes_raw.json").read_text())
    by_postcode = defaultdict(list)
    by_state_locality = {}
    compact_index = {}

    for row in raw:
        pc = str(row.get("postcode") or "").strip().zfill(4)
        loc = str(row.get("locality") or "").strip()
        st = STATE_NAME_TO_CODE.get(str(row.get("state") or "").strip().upper())
        lat = row.get("Lat_precise") or row.get("lat")
        lng = row.get("Long_precise") or row.get("long")
        if not pc or not loc or not st or lat is None or lng is None:
            continue
        try:
            lat_f, lng_f = float(lat), float(lng)
        except (TypeError, ValueError):
            continue
        if not (-44.5 <= lat_f <= -9.0 and 112.0 <= lng_f <= 155.0):
            continue
        loc_title = smart_title(loc)
        entry = {"postcode": pc, "suburb": loc_title, "state": st, "lat": round(lat_f, 5), "lng": round(lng_f, 5)}
        by_postcode[(pc, st)].append(entry)
        key = (st, slugify(loc_title))
        if key not in by_state_locality:
            by_state_locality[key] = entry
        # Compact lookup for postcode search
        if pc not in compact_index:
            compact_index[pc] = {"postcode": pc, "state": st, "suburbs": [], "lat": round(lat_f, 5), "lng": round(lng_f, 5)}
        if loc_title not in compact_index[pc]["suburbs"] and len(compact_index[pc]["suburbs"]) < 8:
            compact_index[pc]["suburbs"].append(loc_title)

    return by_postcode, by_state_locality, compact_index


def resolve_suburb_postcode(address: str, state: str, lat: float, lng: float, by_postcode, explicit_suburb=None, explicit_postcode=None):
    addr_upper = (address or "").upper()
    pc = explicit_postcode
    if not pc:
        # Find last 4-digit AU postcode in address
        matches = re.findall(r"\b(0[289]\d{2}|[1-9]\d{3})\b", addr_upper)
        if matches:
            pc = matches[-1]

    candidates = by_postcode.get((pc, state), []) if pc else []

    if explicit_suburb:
        sub = smart_title(explicit_suburb)
        if pc:
            return sub, pc
        if candidates:
            return sub, candidates[0]["postcode"]
        return sub, pc or ""

    if candidates:
        # Longest locality name present as word boundary in address
        matched = []
        for c in candidates:
            s_up = c["suburb"].upper()
            if re.search(r"\b" + re.escape(s_up) + r"\b", addr_upper):
                matched.append(c)
        if matched:
            matched.sort(key=lambda c: len(c["suburb"]), reverse=True)
            return matched[0]["suburb"], pc
        # Otherwise closest candidate in that postcode by GPS
        best = min(candidates, key=lambda c: haversine_km(lat, lng, c["lat"], c["lng"]))
        return best["suburb"], pc

    # Fallback: try matching any postcode in same state by GPS (rare edge case)
    best_entry = None
    best_dist = 999999.0
    for (p_code, p_st), entries in by_postcode.items():
        if p_st != state:
            continue
        for c in entries:
            d = haversine_km(lat, lng, c["lat"], c["lng"])
            if d < best_dist:
                best_dist = d
                best_entry = c
    if best_entry and best_dist < 40:
        return best_entry["suburb"], best_entry["postcode"]

    return state, pc or ""


def is_valid_au_coord(lat, lng) -> bool:
    try:
        lf, gf = float(lat), float(lng)
        return -44.5 <= lf <= -9.0 and 112.0 <= gf <= 155.0
    except (TypeError, ValueError):
        return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    if args.refresh:
        refresh_feeds()

    by_postcode, by_state_locality, compact_postcodes = load_postcodes()
    verified_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    clinics = []
    seen_slugs = Counter()

    def make_unique_slug(name: str, suburb: str, postcode: str, category: str) -> str:
        base = slugify(f"{name}-{suburb}-{postcode}") or slugify(f"{category}-{suburb}-{postcode}")
        seen_slugs[base] += 1
        if seen_slugs[base] == 1:
            return base
        return f"{base}-{seen_slugs[base]}"

    # 1. Official Federal GP Bulk Billing Practices (3,360 clinics!)
    gp_raw = json.loads((DATA_DIR / "federal_gp_bb_finder.json").read_text())["features"]
    for idx, item in enumerate(gp_raw):
        name = (item.get("name") or "").strip()
        state = STATE_NAME_TO_CODE.get(str(item.get("state") or "").strip().upper())
        lat, lng = item.get("lat"), item.get("lng")
        if not name or not state or not is_valid_au_coord(lat, lng):
            continue
        lat_f, lng_f = round(float(lat), 6), round(float(lng), 6)
        addr = smart_title(item.get("address") or "")
        suburb, postcode = resolve_suburb_postcode(addr, state, lat_f, lng_f, by_postcode)
        slug = make_unique_slug(name, suburb, postcode, "gp")
        clinics.append({
            "id": f"gp-{idx+1}",
            "slug": slug,
            "name": name,
            "category": "gp",
            "categoryLabel": "Bulk Billing GP",
            "categorySlug": "bulk-billing-gp",
            "billingStatus": "100_percent_bulk_billing",
            "billingBadge": "100% Bulk Billing GP",
            "billingNote": "Registered on the Australian Government's official Bulk Billing GP Finder (Medicare Bulk Billing Practice Incentive Program — eligible Medicare consultations bulk billed with $0 gap).",
            "address": addr,
            "suburb": suburb,
            "suburbSlug": slugify(suburb),
            "state": state,
            "postcode": postcode,
            "lat": lat_f,
            "lng": lng_f,
            "phone": normalize_phone(item.get("phone")),
            "website": normalize_url(item.get("url")),
            "sourceName": "Australian Dept of Health & Healthdirect (GP Bulk Billing Finder)",
            "sourceUrl": "https://www.health.gov.au/bulk-billing",
            "verifiedAt": verified_date,
            "medicareProgram": "BBPIP",
        })

    # 2. Official Federal Medicare Urgent Care Clinics (137 clinics!)
    ucc_raw = json.loads((DATA_DIR / "federal_medicare_uccs.json").read_text())["features"]
    for idx, feat in enumerate(ucc_raw):
        a = feat.get("attributes") or {}
        g = feat.get("geometry") or {}
        name = (a.get("Clinic_Name") or a.get("Clinic_name") or "").strip()
        state = STATE_NAME_TO_CODE.get(str(a.get("State") or "").strip().upper())
        lat, lng = g.get("y"), g.get("x")
        if not name or not state or not is_valid_au_coord(lat, lng):
            continue
        lat_f, lng_f = round(float(lat), 6), round(float(lng), 6)
        addr = (a.get("Address") or "").strip()
        suburb, postcode = resolve_suburb_postcode(addr, state, lat_f, lng_f, by_postcode)
        slug = make_unique_slug(name, suburb, postcode, "ucc")
        clinics.append({
            "id": f"ucc-{idx+1}",
            "slug": slug,
            "name": name,
            "practice": a.get("Practice") or None,
            "category": "urgent-care",
            "categoryLabel": "Medicare Urgent Care Clinic",
            "categorySlug": "urgent-care",
            "billingStatus": "100_percent_bulk_billing",
            "billingBadge": "100% Bulk Billed Urgent Care",
            "billingNote": "Federal Medicare Urgent Care Clinic — 100% bulk billed for Medicare cardholders, walk-in urgent non-life-threatening care, open extended hours.",
            "address": addr,
            "suburb": suburb,
            "suburbSlug": slugify(suburb),
            "state": state,
            "postcode": postcode,
            "lat": lat_f,
            "lng": lng_f,
            "phone": None,
            "website": normalize_url(a.get("EXTERNAL_LINK_ClinicWebsite")),
            "sourceName": "Australian Dept of Health (Medicare Urgent Care Clinics Registry)",
            "sourceUrl": "https://www.health.gov.au/find-a-medicare-ucc",
            "verifiedAt": verified_date,
            "medicareProgram": "Medicare UCC",
        })

    # 3. Official Federal Medicare-Eligible MRI Units (421 locations!)
    mri_raw = json.loads((DATA_DIR / "federal_mri_units.json").read_text())["features"]
    for idx, feat in enumerate(mri_raw):
        a = feat.get("attributes") or {}
        g = feat.get("geometry") or {}
        name = (a.get("Practice_Name") or "").strip()
        state = STATE_NAME_TO_CODE.get(str(a.get("State") or "").strip().upper())
        lat, lng = g.get("y"), g.get("x")
        if not name or not state or not is_valid_au_coord(lat, lng):
            continue
        lat_f, lng_f = round(float(lat), 6), round(float(lng), 6)
        addr = (a.get("Practice_Address") or "").strip()
        suburb, postcode = resolve_suburb_postcode(addr, state, lat_f, lng_f, by_postcode)
        slug = make_unique_slug(f"{name}-mri", suburb, postcode, "mri")
        lspn = a.get("LSPN")
        clinics.append({
            "id": f"mri-{idx+1}",
            "slug": slug,
            "name": name,
            "category": "mri-imaging",
            "categoryLabel": "Medicare MRI Imaging",
            "categorySlug": "bulk-billing-mri",
            "billingStatus": "medicare_eligible_confirm_bulk_bill",
            "billingBadge": "Medicare-Eligible MRI (Confirm Gap)",
            "billingNote": f"Licensed Medicare-eligible MRI facility (LSPN {lspn}). Bulk billing availability depends on your GP/specialist referral and MBS item — confirm $0 gap when booking.",
            "address": addr,
            "suburb": suburb,
            "suburbSlug": slugify(suburb),
            "state": state,
            "postcode": postcode,
            "lat": lat_f,
            "lng": lng_f,
            "phone": None,
            "website": None,
            "lspn": lspn,
            "sourceName": "Australian Dept of Health (Medicare MRI Unit Locations)",
            "sourceUrl": "https://www.health.gov.au/topics/diagnostic-imaging",
            "verifiedAt": verified_date,
            "medicareProgram": "Medicare MRI",
        })

    # 4. Official Federal Medicare-Eligible PET Units (139 locations!)
    pet_raw = json.loads((DATA_DIR / "federal_pet_units.json").read_text())["features"]
    for idx, feat in enumerate(pet_raw):
        a = feat.get("attributes") or {}
        g = feat.get("geometry") or {}
        name = (a.get("Practice_Name") or "").strip()
        state = STATE_NAME_TO_CODE.get(str(a.get("State") or "").strip().upper())
        lat, lng = g.get("y"), g.get("x")
        if not name or not state or not is_valid_au_coord(lat, lng):
            continue
        lat_f, lng_f = round(float(lat), 6), round(float(lng), 6)
        addr = (a.get("Practice_Address") or "").strip()
        suburb, postcode = resolve_suburb_postcode(addr, state, lat_f, lng_f, by_postcode)
        slug = make_unique_slug(f"{name}-pet", suburb, postcode, "pet")
        clinics.append({
            "id": f"pet-{idx+1}",
            "slug": slug,
            "name": name,
            "category": "pet-imaging",
            "categoryLabel": "Medicare PET Scan",
            "categorySlug": "pet-scan",
            "billingStatus": "medicare_eligible_confirm_bulk_bill",
            "billingBadge": "Medicare-Eligible PET Scan",
            "billingNote": "Officially accredited Medicare-eligible PET imaging unit. Confirm bulk billing / out-of-pocket gap with the imaging provider for your referral code.",
            "address": addr,
            "suburb": suburb,
            "suburbSlug": slugify(suburb),
            "state": state,
            "postcode": postcode,
            "lat": lat_f,
            "lng": lng_f,
            "phone": None,
            "website": None,
            "sourceName": "Australian Dept of Health (Medicare PET Unit Locations)",
            "sourceUrl": "https://www.health.gov.au/topics/diagnostic-imaging",
            "verifiedAt": verified_date,
            "medicareProgram": "Medicare PET",
        })

    # 5. Endometriosis & Pelvic Pain Clinics (33 clinics!)
    endo_raw = json.loads((DATA_DIR / "federal_endo_clinics.json").read_text())["features"]
    for idx, feat in enumerate(endo_raw):
        a = feat.get("attributes") or {}
        g = feat.get("geometry") or {}
        name = (a.get("Clinic_Name") or "").strip()
        state = STATE_NAME_TO_CODE.get(str(a.get("State") or "").strip().upper())
        lat, lng = g.get("y"), g.get("x")
        if not name or not state or not is_valid_au_coord(lat, lng):
            continue
        lat_f, lng_f = round(float(lat), 6), round(float(lng), 6)
        addr = (a.get("Address") or "").strip()
        suburb, postcode = resolve_suburb_postcode(
            addr, state, lat_f, lng_f, by_postcode,
            explicit_suburb=a.get("Locality"),
            explicit_postcode=str(a.get("Postcode") or "").strip() or None,
        )
        slug = make_unique_slug(f"{name}-pelvic-pain", suburb, postcode, "endo")
        clinics.append({
            "id": f"endo-{idx+1}",
            "slug": slug,
            "name": name,
            "category": "womens-health",
            "categoryLabel": "Endometriosis & Pelvic Pain Clinic",
            "categorySlug": "womens-health",
            "billingStatus": "medicare_funded_clinic",
            "billingBadge": "Federal Medicare-Funded Clinic",
            "billingNote": "Australian Government funded Endometriosis & Pelvic Pain Clinic. Confirm consultation bulk billing eligibility when booking.",
            "address": addr,
            "suburb": suburb,
            "suburbSlug": slugify(suburb),
            "state": state,
            "postcode": postcode,
            "lat": lat_f,
            "lng": lng_f,
            "phone": None,
            "website": normalize_url(a.get("Website")),
            "sourceName": "Australian Dept of Health (Endometriosis & Pelvic Pain Clinics)",
            "sourceUrl": "https://www.health.gov.au/our-work/endometriosis-and-pelvic-pain-clinics",
            "verifiedAt": verified_date,
            "medicareProgram": "Endo Clinic",
        })

    # 6. Perinatal / Medicare Mental Health Centres (21 centres!)
    mh_raw = json.loads((DATA_DIR / "federal_mental_health.json").read_text())["features"]
    for idx, feat in enumerate(mh_raw):
        a = feat.get("attributes") or {}
        g = feat.get("geometry") or {}
        name = (a.get("Centre_Name") or "").strip()
        state = STATE_NAME_TO_CODE.get(str(a.get("STATE_NAME_2026") or "").strip().upper())
        lat, lng = g.get("y"), g.get("x")
        if not name or not state or not is_valid_au_coord(lat, lng):
            continue
        lat_f, lng_f = round(float(lat), 6), round(float(lng), 6)
        addr = (a.get("Address") or "").strip()
        suburb, postcode = resolve_suburb_postcode(addr, state, lat_f, lng_f, by_postcode, explicit_suburb=a.get("Locality"))
        slug = make_unique_slug(name, suburb, postcode, "mh")
        status = a.get("Operational_Status") or "Operational"
        clinics.append({
            "id": f"mh-{idx+1}",
            "slug": slug,
            "name": name,
            "category": "mental-health",
            "categoryLabel": "Medicare Mental Health Centre",
            "categorySlug": "mental-health",
            "billingStatus": "100_percent_bulk_billing",
            "billingBadge": f"Free Medicare Mental Health ({status})",
            "billingNote": f"Australian Government funded Perinatal & Medicare Mental Health Centre (Status: {status}). Free mental health support for eligible patients.",
            "address": addr,
            "suburb": suburb,
            "suburbSlug": slugify(suburb),
            "state": state,
            "postcode": postcode,
            "lat": lat_f,
            "lng": lng_f,
            "phone": None,
            "website": None,
            "sourceName": "Australian Dept of Health (Perinatal Mental Health Centres)",
            "sourceUrl": "https://www.health.gov.au/our-work/medicare-mental-health-centres",
            "verifiedAt": verified_date,
            "medicareProgram": "Medicare Mental Health",
        })

    # Build suburb index
    suburb_map = {}
    for c in clinics:
        key = (c["state"], c["suburbSlug"])
        if key not in suburb_map:
            suburb_map[key] = {
                "state": c["state"],
                "stateName": STATE_FULL_NAMES[c["state"]],
                "stateSlug": c["state"].lower(),
                "suburb": c["suburb"],
                "suburbSlug": c["suburbSlug"],
                "postcode": c["postcode"],
                "lat": c["lat"],
                "lng": c["lng"],
                "totalClinics": 0,
                "gpCount": 0,
                "uccCount": 0,
                "mriCount": 0,
                "petCount": 0,
                "womensHealthCount": 0,
                "mentalHealthCount": 0,
            }
        s = suburb_map[key]
        s["totalClinics"] += 1
        if c["category"] == "gp":
            s["gpCount"] += 1
        elif c["category"] == "urgent-care":
            s["uccCount"] += 1
        elif c["category"] == "mri-imaging":
            s["mriCount"] += 1
        elif c["category"] == "pet-imaging":
            s["petCount"] += 1
        elif c["category"] == "womens-health":
            s["womensHealthCount"] += 1
        elif c["category"] == "mental-health":
            s["mentalHealthCount"] += 1

    suburbs_list = sorted(suburb_map.values(), key=lambda x: (-x["totalClinics"], x["state"], x["suburb"]))

    # Summary stats
    by_state = Counter(c["state"] for c in clinics)
    by_cat = Counter(c["category"] for c in clinics)
    stats = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "dataDate": verified_date,
        "totalClinics": len(clinics),
        "totalSuburbs": len(suburbs_list),
        "total100PercentBulkBilling": sum(1 for c in clinics if c["billingStatus"] == "100_percent_bulk_billing"),
        "byState": dict(sorted(by_state.items(), key=lambda kv: -kv[1])),
        "byCategory": dict(sorted(by_cat.items(), key=lambda kv: -kv[1])),
        "topSuburbs": suburbs_list[:30],
        "topVicSuburbs": [s for s in suburbs_list if s["state"] == "VIC"][:25],
        "topNswSuburbs": [s for s in suburbs_list if s["state"] == "NSW"][:20],
        "topQldSuburbs": [s for s in suburbs_list if s["state"] == "QLD"][:15],
        "sources": [
            {"name": "GP Bulk Billing Finder (Healthdirect / Dept of Health)", "url": "https://www.health.gov.au/bulk-billing", "count": by_cat["gp"]},
            {"name": "Medicare Urgent Care Clinics (Dept of Health)", "url": "https://www.health.gov.au/find-a-medicare-ucc", "count": by_cat["urgent-care"]},
            {"name": "Medicare MRI Unit Locations (Dept of Health)", "url": "https://www.health.gov.au/topics/diagnostic-imaging", "count": by_cat["mri-imaging"]},
            {"name": "Medicare PET Unit Locations (Dept of Health)", "url": "https://www.health.gov.au/topics/diagnostic-imaging", "count": by_cat["pet-imaging"]},
            {"name": "Endometriosis & Pelvic Pain Clinics (Dept of Health)", "url": "https://www.health.gov.au/our-work/endometriosis-and-pelvic-pain-clinics", "count": by_cat["womens-health"]},
            {"name": "Perinatal Mental Health Centres (Dept of Health)", "url": "https://www.health.gov.au/our-work/medicare-mental-health-centres", "count": by_cat["mental-health"]},
        ],
    }

    (DATA_DIR / "clinics.json").write_text(json.dumps(clinics, separators=(",", ":")))
    (DATA_DIR / "suburbs.json").write_text(json.dumps(suburbs_list, separators=(",", ":")))
    (DATA_DIR / "stats.json").write_text(json.dumps(stats, indent=2))
    (DATA_DIR / "postcodes_index.json").write_text(json.dumps(compact_postcodes, separators=(",", ":")))

    print(f"=== DATASET BUILD COMPLETE ===")
    print(f"Total verified official clinics: {len(clinics):,}")
    print(f"Total 100% Bulk Billed clinics:  {stats['total100PercentBulkBilling']:,}")
    print(f"Total unique suburbs covered:    {len(suburbs_list):,}")
    print(f"By category: {dict(by_cat)}")
    print(f"By state:    {dict(by_state)}")
    print("\nTop 15 VIC Suburbs:")
    for s in stats["topVicSuburbs"][:15]:
        print(f"  {s['suburb']:22s} ({s['postcode']}) -> total={s['totalClinics']:2d} (GP={s['gpCount']}, UCC={s['uccCount']}, MRI={s['mriCount']})")
    print("\nCheck Box Hill / Melbourne / Glen Waverley / Clayton / Carlton:")
    for check in ["box-hill", "melbourne", "glen-waverley", "clayton", "carlton", "dandenong", "footscray", "preston"]:
        s = suburb_map.get(("VIC", check))
        print(f"  VIC/{check}: {s['totalClinics'] if s else 0} clinics (GP={s['gpCount'] if s else 0}, MRI={s['mriCount'] if s else 0}, UCC={s['uccCount'] if s else 0})")


if __name__ == "__main__":
    main()
