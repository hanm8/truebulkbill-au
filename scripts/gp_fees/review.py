"""Build a standalone, local-only view of the current fee audit. No patient data."""

import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
CONFIRMATIONS = HERE.parents[1] / "web" / "src" / "data" / "practice-confirmations.json"


# The audit cache can contain amount hints for internal checks. They must
# stay out of any report, export or patient-facing policy.
PRICE = re.compile(r"[$＄]|\bAUD\b|\d\s*(?:元|澳元|澳币|dollars?|cents?)", re.IGNORECASE)
RULE_KINDS = {"age", "card", "doctor", "time", "paid", "check", "phone", "extra"}


def reviewed_policy(policy):
    lines = policy.get("lines", [])
    if not isinstance(lines, list) or any(
        not isinstance(rule, dict)
        or set(rule) != {"kind", "en", "zh"}
        or rule["kind"] not in RULE_KINDS
        or any(not isinstance(rule[lang], str) or not rule[lang].strip() for lang in ("en", "zh"))
        for rule in lines
    ):
        raise ValueError("Provide a bilingual, supported eligibility rule")
    en = " ".join(rule["en"] for rule in lines) if lines else policy.get("note", "")
    zh = "".join(rule["zh"] for rule in lines) if lines else policy.get("zh", "")
    if not en or not zh or PRICE.search(en) or PRICE.search(zh):
        raise ValueError("Use bilingual conditions without prices")
    return {"en": en, "zh": zh, **({"lines": lines} if lines else {})}


def public_url(value):
    if not value or not isinstance(value, str):
        return None
    try:
        url = urlsplit(value)
        if (
            url.scheme == "https"
            and url.hostname
            and not (url.username or url.password)
        ):
            return value
    except ValueError:
        pass
    return None


def rows_for_report(audit, snapshot, confirmations):
    practices = {entry["key"]: entry for entry in snapshot["practices"]}
    for row in audit:
        key = row["key"]
        p = practices.get(key, {})
        c = confirmations.get(key) if p else None
        if c and any(PRICE.search(c.get(k) or "") for k in ("summary", "summaryZh")):
            c = None
        policy = p.get("policy", {})
        text = policy.get("zh") or (row.get("reviewNoteZh") if not p else "") or ""
        lines = policy.get("lines", [])
        if PRICE.search(text) or any(PRICE.search(line["zh"]) for line in lines):
            text, lines = "", []
        # Include only the reviewed, public attributes. No private submissions,
        # internal notes, logs, contacts, identity tokens or raw HTML.
        yield {
            "name": p.get("name") or row["name"] or "尚未核对机构名",
            "area": row.get("suburb") or "",
            "pc": row.get("postcode") or "",
            "address": p.get("address") or row.get("address") or "",
            "fee": public_url(p.get("feeUrl") or row.get("feeUrl")),
            "web": public_url(row.get("website")),
            "booking": public_url(row.get("hotdocUrl")),
            "bookingPolicy": row.get("hotdoc") or "unknown",
            "policy": text,
            "rules": [{"kind": line["kind"], "zh": line["zh"]} for line in lines],
            "checked": p.get("checkedAt") or row.get("reviewedOn"),
            "match": p.get("state") or row["comparison"],
            "webPolicy": row.get("webPolicy") or "unknown",
            "gov": bool(row.get("government")),
            "extra": bool(p.get("additional")),
            "duplicate": bool(row.get("needsReview")),
            "visible": bool(p),
            "manual": bool(row.get("manualReview")),
            "fetch": row["fetch"],
            "confirmation": {
                k: c.get(k)
                for k in (
                    "confirmedAt",
                    "reviewedAt",
                    "expiresAt",
                    "billing",
                    "summaryZh",
                    "summary",
                )
            }
            if c
            else None,
        }


def write_report(cache, audit, snapshot, confirmations_file=CONFIRMATIONS):
    confirmations = json.loads(confirmations_file.read_text(encoding="utf-8"))
    data = {
        "date": snapshot["governmentAsOf"],
        "rows": list(rows_for_report(audit, snapshot, confirmations)),
    }
    payload = json.dumps(
        data, ensure_ascii=False, allow_nan=False, separators=(",", ":")
    )
    template = (HERE / "review.html").read_text(encoding="utf-8")
    logic = (HERE / "review-filters.js").read_text(encoding="utf-8")
    page = template.replace("/*__FILTERS__*/", logic).replace(
        "__AUDIT_JSON__", payload.replace("<", r"\u003c")
    )
    target = cache / "melbourne-gp-review.html"
    target.write_text(page, encoding="utf-8")
    return target


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    cache = parser.parse_args().cache
    audit = json.loads((cache / "audit.json").read_text(encoding="utf-8"))
    snapshot = json.loads((cache / "gp-fees.json").read_text(encoding="utf-8"))
    print(write_report(cache, audit, snapshot))
