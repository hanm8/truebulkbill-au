"""Conservative GP consultation policy signals. Never infer a price or a clinic attestation."""

import re
from datetime import datetime, timezone
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from .fetch import PROFILE
from .source import norm

MEL = ZoneInfo("Australia/Melbourne")
UNKNOWN = "unknown"
BULK = r"\bbulk[ -]?bill(?:s|ed|ing)?\b"
INCIDENTAL = re.compile(
    r"\b(?:vaccin\w*|pathology|allied health|skin checks?|pap smears?|mental health plans?|care plans?|immunis\w*|implanon|physio\w*|pregnancy tests?|podiatr\w*|procedures?|dental treatments?|psycholog\w+|blood tests?|incentives?|blood collection|flu (?:shots?|clinics?)|care assessments?)\b",
    re.I,
)
RESTRICTED = re.compile(
    r"\b(?:under\s+(?:the age of )?\d+|concession|pension(?:er)?s?|children|dva|health ?care card|hcc|card holders only|weekdays?|mon(?:day)?\s*(?:to|-)\s*fri(?:day)?|(?:pre[ -]?booked|scheduled|booked) appointments?|selected? (?:eligible )?(?:medical )?services?|select (?:eligible )?(?:medical )?services?|eligible services only|during (?:normal|ordinary|business) hours|weekends? (?:are |is )?private|certain (?:patients|doctors)|some (?:patients|doctors)|selected (?:patients|doctors)|existing patients only|at (?:the )?doctors?['’]? discretion|case by case|on request|limited to)\b",
    re.I,
)
NEGATION = re.compile(
    r"\b(?:not|no|never|no longer|cannot|unable to|don't|do not|doesn't|won't|cease|ceased|stopped)(?:\s+\w+){0,3}\s+"
    + BULK
)
PRIVATE = re.compile(
    r"(?:\b(?:private|privately)[ -]?bill(?:ing|ed|s)?|\bwe (?:are |have )?(?:a )?private (?:practice|clinic))\b"
)
ALL = re.compile(
    r"(?:\b(?:fully|100\s*%|entirely|exclusively)\s*"
    + BULK
    + r"|"
    + BULK
    + r".{0,55}?\b(?:all|every|anyone|everyone)\b.{0,56}?\b(?:consultations?|gp visits?|patients?|medicare|appointments?|card ?holders?)\b"
    r"|\ball (?:eligible |regular |standard |valid |gp |our )*(?:medicare|patients?|consultations?|appointments?).{0,60}?"
    + BULK
    + r"|\b(?:we |practice |clinic )(?:now )?bulk[ -]?bills? (?:eligible |standard |all )*(?:gp appointments|medicare card holders|medicare patients|consultations for patients with (?:a )?medicare)\b)"
)
MIXED = re.compile(
    r"\bmixed[ -]?billing\b|(?:gap|out.of.pocket) fee (?:will )?appl(?:y|ies) (?:to|for) (?:all|standard|gp)"
)
FUTURE = re.compile(
    r"\b(?:from|as of|effective|starting|on)\s+(?:the )?(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\s+(\d{4})",
    re.I,
)
NON_MEDICARE = re.compile(
    r"(?:non[ -]?medicare|without (?:a )?(?:valid )?medicare|no medicare|not covered by medicare|ineligible for medicare)"
)
IGNORE = re.compile(
    r"^(?:do you|can i|what is|how (?:does|can)|is there|are you|are we)\b|(?:\b(?:used to|previously|formerly)\b)|\?\s*$"
)


def date_of(stamp):
    return datetime.fromtimestamp(stamp, timezone.utc).astimezone(MEL).date().isoformat()


NUM_DATE = re.compile(r"\b(\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{4}-\d\d-\d\d)\b")
DOCTOR = re.compile(
    r"\b(?:dr|doctor)\.?\s+[a-z'-]+(?:\s+[a-z'-]+){0,3}\s+(?:(?:will|now|only|is|currently|also) )*" + BULK
)
SCOPE = re.compile(
    r"\b(?:select(?:ed)? (?:eligible )?(?:medical )?services?|walk[ -]?ins?|weekends?|weekdays?|after[ -]?hours|saturdays?|sundays?|booked appointments?|scheduled appointments?)\b"
)
PAID = re.compile(
    r"private(?:ly)? (?:billed|billing|fees?)|\$\d+|gap (?:fee|payment)|surcharge|additional (?:fee|charge)|out.of.pocket (?:cost|fee)|fees? (?:will )?appl"
)
STANDARD_FEE = re.compile(
    r"^(?:[-* ]+)?(?:regular hours\s*[-–]\s*|fees are:\s*|the current fee for a )?"
    r"standard (?:gp )?(?:consult(?:ation)?|appointment)(?:\s*\((?:item 23|on weekdays)\))?"
    r"(?:\s+(?:is|fee))?\s*[:–-]?\s*\$\s*(\d{1,4}(?:\.\d{1,2})?)"
    r"(?:\s*\(with a gap fee of \$[\d.]+\))?\.?\s*$",
    re.I,
)


def standard_fee(text):
    """Single, explicitly labelled total only. Candidate for review, never a public gap."""
    amounts = set()
    lines = text.splitlines()
    for i, line in enumerate(lines):
        match = STANDARD_FEE.fullmatch(line.strip())
        if not match:
            continue
        context = " ".join(lines[max(0, i - 2) : i]).lower()[-150:]
        if re.search(
            r"rebate|medicare benefit|out.of.pocket|gap|weekend|after.hours|non.medicare|without (?:a )?medicare|saturday|sunday|holiday|telehealth|concession|pension|overseas|\bdr\b",
            context,
        ):
            continue
        amount = float(match.group(1))
        if 0 < amount <= 5000:
            amounts.add(amount)
    return next(iter(amounts)) if len(amounts) == 1 else None


def future_change(text, today):
    if re.search(
        r"\b(?:next (?:month|year|week)|will soon|from next|soon to|planning to|intend to)\b", text, re.I
    ):
        return True
    candidates = [(" ".join(m.groups()), ("%d %B %Y", "%d %b %Y")) for m in FUTURE.finditer(text)]
    candidates += [
        (m[1].replace("/", "-").replace(".", "-"), ("%d-%m-%Y", "%Y-%m-%d")) for m in NUM_DATE.finditer(text)
    ]
    for token, formats in candidates:
        for fmt in formats:
            try:
                if datetime.strptime(token, fmt).date() > today:
                    return True
                break
            except ValueError:
                continue
    return False


def classify(text, today):
    lines = [" ".join(t.lower().replace("–", "-").replace("’", "'").split()) for t in text.splitlines()]
    found = set()
    limited = False
    for i, line in enumerate(lines):
        if not line or len(line) > 3000:
            continue
        if (
            SCOPE.search(line)
            and PAID.search(line)
            and not (INCIDENTAL.search(line) or NON_MEDICARE.search(line))
        ):
            limited = True
        if not re.search(r"bill|gap fee", line):
            continue
        for sentence in re.split(r"(?<!\bdr\.)(?<=[.!?])\s+", line):
            if not re.search(r"bill|gap fee", sentence) or IGNORE.search(sentence):
                continue
            context = " ".join(lines[max(0, i - 2) : i])[-130:] + " " + sentence
            if (
                future_change(context, today)
                or DOCTOR.search(sentence)
                or (
                    re.search(BULK, sentence)
                    and re.search(
                        r"\b(?:aged?|ages?) \d+|\b(?:only available|individual doctors)\b", sentence
                    )
                )
            ):
                found.add("review")
                continue
            if (
                "will " in sentence
                and re.search(BULK, sentence)
                and not (FUTURE.search(context) or NUM_DATE.search(context))
            ):
                found.add("review")
                continue
            if INCIDENTAL.search(sentence) and not re.search(
                r"\b(?:gp (?:visits?|appointments?|consultations?)|standard consult|general practice)\b",
                sentence,
            ):
                continue
            if NON_MEDICARE.search(sentence):
                continue
            if re.search(BULK, sentence) and re.search(
                r"both .*privat|following patients|available for these|following groups", sentence
            ):
                found.add("conditional")
                continue
            if re.search(
                r"\b(?:not all|not every|no guarantee|cannot guarantee|not (?:a )?fully|may (?:be )?available|may (?:be )?bulk|depending on|subject to)\b",
                sentence,
            ):
                if re.search(BULK, sentence):
                    found.add("review")
                continue
            if NEGATION.search(sentence):
                found.add("review")
            elif MIXED.search(sentence) and (
                len(sentence.split()) > 1
                and "|" not in sentence
                and not re.search(r"\bnot (?:a )?mixed", sentence)
            ):
                found.add("conditional")
            elif re.search(BULK, sentence):
                following = (
                    " ".join(lines[i + 1 : i + 6])[:324] if sentence.endswith((":", " for", " to")) else ""
                )
                if RESTRICTED.search(sentence + " " + following) or re.search(
                    r"\b(?:only|excluding|except|unless|at .*discretion|eligible groups)\b", sentence
                ):
                    found.add("conditional")
                elif re.search(
                    r"\b(?:a|are|is|as) bulk[ -]?billing (?:medical |gp |family )*(?:clinic|practice|centre)\b",
                    sentence,
                ) and not ALL.search(sentence):
                    found.add("generic")
                elif ALL.search(sentence) and not re.search(
                    r"\b(?:not|no longer|some|unless|extra|if|most|might|may|can|gap fee|reduced fee|up to|between|after hours|telehealth|only|registered|my[- ]?medicare|enrol\w*)\b",
                    sentence,
                ):
                    found.add("all")
            elif PRIVATE.search(sentence) and not re.search(
                r"(?:no |not |except |only |do not |not a )private|non[- ]?medicare|previously|may be|if you|will be privately",
                sentence,
            ):
                found.add("private")
    if "generic" in found:
        found.remove("generic")
        if not found:
            return "review"
    if "all" in found and (
        limited
        or re.search(
            r"\b(?:aged? \d+ (?:to|-) \d+|aged? \d+[-–]\d+|fees? (?:are )?payable at (?:the )?time of (?:your )?consultation|payment (?:is )?required at (?:the )?time of (?:your )?consultation)\b",
            text,
            re.I,
        )
    ):
        return "review"
    if "review" in found or ("all" in found and len(found) > 1):
        return "review"
    if "conditional" in found:
        return "conditional"
    if "private" in found:
        return "private"
    return "all" if "all" in found else UNKNOWN


def site_matches(c, text):
    """A dedicated practice name alone cannot distinguish multiple branches on one domain."""

    def compact(x):
        return re.sub(r"\D+", "", x or "")

    digits = compact(c.get("phone"))[-9:]
    phone = len(digits) == 9 and digits in compact(text)
    location = norm(c.get("suburb"))
    t = norm(text)
    pc = c.get("postcode") or ""
    has_area = bool(pc and re.search(r"\b" + re.escape(pc) + r"\b", t)) or bool(
        location and (" " + location + " ") in (" " + t + " ")
    )
    name = norm(c.get("name"))
    address = norm(c.get("address"))
    street = re.findall(r"\b(\d+[a-z]?)\s+([a-z]{3,})\b", address)
    address_match = any(
        f"{n} {word}" in t for n, word in street if word not in {"vic", "unit", "level", "suite", "shop"}
    )
    return (
        (phone and has_area)
        or (has_area and (address_match or (name and name in t)))
        or (phone and name and name in t)
    )


def analyse(c, result, today):
    pages = result.get("pages", [])
    if not pages:
        return {"billing": UNKNOWN, "state": result["state"]}
    if not site_matches(c, pages[0][1]) and not c["curated"]:
        return {"billing": UNKNOWN, "state": "verify_identity"}
    evidence = []
    fee_candidates = set()
    for url, text, stamp in pages:
        if PROFILE.search(urlsplit(url).path) or not url.startswith("https://"):
            continue
        # Shared-domain fee pages must be attributable to this branch.
        if not site_matches(c, text) and url != c.get("feesUrl") and (url != pages[0][0] or not c["curated"]):
            continue
        amount = standard_fee(text)
        if amount is not None:
            fee_candidates.add((amount, url))
        state = classify(text, today)
        if state != UNKNOWN:
            evidence.append({"url": url, "billing": state, "date": date_of(stamp)})
    fee = {}
    if len({amount for amount, url in fee_candidates}) == 1:
        amount, source = sorted(fee_candidates)[0]
        fee = {"standardFeeCandidate": amount, "standardFeeSource": source}
    if not evidence:
        return {"state": "no_policy", "billing": UNKNOWN, **fee}
    evidence.sort(key=lambda x: bool(re.search(r"fees?|billing|pricing", urlsplit(x["url"]).path, re.I)))
    types = {e["billing"] for e in evidence}
    return {
        "state": "read",
        "billing": "review" if len(types) > 1 else evidence[-1]["billing"],
        "url": evidence[-1]["url"],
        "date": min(e["date"] for e in evidence),
        "evidence": evidence,
        **fee,
    }


def reconcile(government, website, booking=UNKNOWN):
    signals = {v for v in (website, booking) if v != UNKNOWN}
    if "review" in signals or len(signals) > 1:
        return "review"
    if government:
        if signals.intersection({"private", "conditional"}):
            return "review"
        if website == "all":
            return "consistent"
        return "government_only"
    if website == "all":
        return "clinic_only"
    if website in ("conditional", "private"):
        return website
    return UNKNOWN
