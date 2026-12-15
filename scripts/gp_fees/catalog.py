"""Local clinic links supplement, never replace, the two government sources."""

import json
import re
from pathlib import Path
from urllib.parse import urlsplit

from .fetch import Stop, clean_url, hotdoc_link
from .region import Region
from .source import identity, load_candidates, norm

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
WEB = ROOT / "web" / "src" / "data"


def read(path):
    return Path(path).read_text(encoding="utf-8")


def write_json(path, data):
    path = Path(path)
    payload = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)
    tmp = path.with_suffix(path.suffix + ".part")
    tmp.write_text(payload + "\n", encoding="utf-8")
    tmp.replace(path)


def clinic_url(value):
    if not value:
        return None
    value = re.sub(r"^(?:https?://){2}", "https://", value.strip(), flags=re.I)
    if "://" not in value:
        value = "https://" + value
    try:
        return clean_url(value)
    except Stop:
        return None


def catalogue(cache, feed):
    region_file = cache / "greater-melbourne.geojson"
    directory = WEB / "clinics.json"
    rows = load_candidates(region_file, cache / "ga-149331.csv", feed, directory)
    region = Region(region_file)
    loc = json.loads(read(HERE / "local.json"))
    sites = json.loads(read(HERE / "sites.json"))
    base = {row["slug"]: row for row in json.loads(read(directory))}
    by_key = {row["key"]: row for row in rows}
    for new in loc:
        if not region.contains(new["lng"], new["lat"]):
            raise ValueError("A local addition is outside Greater Melbourne")
        if new["key"] in by_key:
            current = by_key[new["key"]]
            if identity(new) != identity(current):
                raise ValueError("Local identity mismatch")
            sites[new["key"]] = {k: new[k] for k in ("website", "feesUrl", "phone", "bookingUrl")}
        else:
            if any(norm(x["name"]) == norm(new["name"]) and x["postcode"] == new["postcode"] for x in rows):
                raise ValueError("Review potential duplicate before importing " + new["name"])
            rows.append(new)
    if len(set(r["key"] for r in rows)) != len(rows):
        raise ValueError("Ambiguous clinic identifiers")
    for c in rows:
        entry = sites.get(c["key"])
        if entry:
            if entry.get("label", c["name"]) != c["name"]:
                raise ValueError("Link belongs to a different practice")
            c.update({k: v for k, v in entry.items() if k != "label"})
        c["curated"] = bool(entry or c in loc)
        c["hotdocUrl"] = hotdoc_link(c.get("bookingUrl") or "", c["postcode"]) or hotdoc_link(
            c.get("website") or "", c["postcode"]
        )
        # Prefer the curated contact details, then the current (not legacy) official website.
        c["website"] = clinic_url(c["website"])
        if not c["website"] and c["slug"]:
            c["website"] = clinic_url(base[c["slug"]]["website"])
        if c["website"] and urlsplit(c["website"]).hostname is None:
            raise ValueError("Invalid website")
    return sorted(rows, key=lambda x: x["key"])
