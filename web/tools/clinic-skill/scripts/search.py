"""Read one TrueBulkBill search object from stdin and print the verified JSON response."""
import json
import re
import sys
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

SITE = "https://truebulkbill.com.au/"
ENDPOINT = SITE + "api/agent/clinics"
CHOICES = {
    "state": "ACT NSW NT QLD SA TAS VIC WA",
    "category": "gp urgent-care mri-imaging pet-imaging womens-health mental-health",
    "billing": "general conditional review private",
    "age": "adult child age16",
    "card": "medicare pension healthCare dva",
    "day": "sat sun",
    "lang": "en zh",
}
FLAGS = {"newPatientsOnly", "chineseOnly", "onlineBookingOnly"}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def validate(query):
    if not isinstance(query, dict) or set(query) - CHOICES.keys() - FLAGS - {"q", "limit", "radiusKm"}:
        raise ValueError
    q = query.get("q")
    if not isinstance(q, str) or not re.fullmatch(r"[\w .,'’&()\-]{2,100}", q.strip()):
        raise ValueError
    if "_" in q or (q.strip().isdigit() and len(q.strip()) != 4) or re.search(r"\d{5}", q):
        raise ValueError
    for key, values in CHOICES.items():
        if key in query and query[key] not in values.split():
            raise ValueError
    if any(type(query[key]) is not bool for key in FLAGS & query.keys()):
        raise ValueError
    limit, radius = query.get("limit", 3), query.get("radiusKm", 25)
    if type(limit) is not int or not 1 <= limit <= 10:
        raise ValueError
    if type(radius) not in (int, float) or not 1 <= radius <= 150:
        raise ValueError


def search(query):
    request = Request(ENDPOINT, data=json.dumps(query).encode(),
                      headers={"Content-Type": "application/json", "Accept": "application/json",
                               "User-Agent": "TrueBulkBill-Clinic-Search/1.1"})
    with build_opener(NoRedirect).open(request, timeout=12) as response:
        if response.status != 200 or response.headers.get_content_type() != "application/json":
            raise RuntimeError
        data = json.loads(response.read(524288))
    if (not isinstance(data, dict) or not isinstance(data.get("results"), list)
            or type(data.get("total")) is not int or data["total"] < len(data["results"])
            or not isinstance(data.get("citation"), dict) or data["citation"].get("url") != SITE
            or any(not isinstance(row, dict) or not str(row.get("clinicUrl")).startswith(SITE)
                   for row in data["results"])):
        raise RuntimeError
    return data


def main():
    try:
        raw = sys.stdin.buffer.read(4097)
        if len(raw) > 4096:
            raise ValueError
        query = json.loads(raw)
        validate(query)
    except (ValueError, TypeError):
        sys.exit("Invalid input. Send only a public area or clinic and supported search filters as JSON.")
    try:
        data = search(query)
    except HTTPError as err:
        sys.exit(f"TrueBulkBill HTTP {err.code}. Search failed. No result count available.")
    except (URLError, OSError, ValueError, RuntimeError):
        sys.exit("TrueBulkBill unavailable or response invalid. No result count available.")
    print(json.dumps(data, ensure_ascii=False))


if __name__ == "__main__":
    main()
