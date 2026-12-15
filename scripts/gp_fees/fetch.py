"""Bounded, public, first-party clinic HTML reads. No cookies, forms or patient data."""

from __future__ import annotations

import concurrent.futures
import fnmatch
import hashlib
import http.client
import ipaddress
import json
import re
import socket
import ssl
import threading
import time
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, urljoin, urlsplit, urlunsplit

BOT = "TrueBulkBillAU"
UA = f"{BOT}/1.0 (+https://truebulkbill.com.au/)"
MAX_BYTES = 2_500_000
CONTEXT = ssl.create_default_context()
BLOCKED = (
    "hotdoc.com.au",
    "healthengine.com.au",
    "healthdirect.gov.au",
    "google.com",
    "google.com.au",
    "facebook.com",
    "instagram.com",
    "linkedin.com",
    "youtube.com",
    "googleapis.com",
    "health.gov.au",
    "automedsystems.com.au",
    "bit.ly",
    "goo.gl",
)
FEE = re.compile(
    r"\b(?:fees?|billing|prices?|pricing|charges?|consultation costs?|costs? of (?:a )?visit)\b", re.I
)
INFO = re.compile(
    r"patient (?:info(?:rmation)?|resources|guide)|practice (?:information|fees)|frequently asked|faqs?", re.I
)
EXCLUDE = re.compile(
    r"sign[- ]?(?:in|up)|log[- ]?(?:in|out)|portal|unsubscribe|payment|cart|book[- ]?now|wp-admin|wp-json|\.pdf\b|vaccin|pathology|dental[- ]?fees|cosmetic|skin[- ]?check|physio",
    re.I,
)
# A shared footer can make individual doctors, unrelated services or news articles
# look like a clinic policy. Exclude them on discovery AND when replaying a cache.
PROFILE = re.compile(
    r"/(?:ah-specialists?|our-team|our-doctors|team|staff|doctors?|providers?|practitioners?|practitioner-profiles?|"
    r"specialists?|news|blog|privacy(?:-policy)?|terms(?:-of-use)?|author|category|tag|careers?|jobs|"
    r"dr-[^/]+|20\d\d/\d{1,2}/\d{1,2})(?:[./]|$)",
    re.I,
)
HOTDOC = re.compile(r"^/medical-centres/([\w-]+-vic-(\d{4}))/([\w-]+)/doctors/?$", re.I)


class Stop(Exception):
    """A failed or prohibited read, never evidence of a billing policy."""


def clean_url(url, allowed=None):
    try:
        p = urlsplit(url.strip())
        host = (p.hostname or "").lower().rstrip(".")
        if (
            p.scheme not in {"https", "http"}
            or p.username is not None
            or p.password is not None
            or p.port not in (None, 443 if p.scheme == "https" else 80)
            or not re.fullmatch(r"(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}", host)
            or any(host == s or host.endswith("." + s) for s in BLOCKED)
            or any(c in url for c in "\\\n\r\t")
            or len(url) > 1024
        ):
            raise Stop("unsafe_or_external")
        if allowed and host.removeprefix("www.") != allowed:
            raise Stop("external_redirect")
        # Only public brochure pages, never follow tokenised links.
        return urlunsplit((p.scheme, host, quote(p.path or "/", safe="/%+:~._-"), "", ""))
    except (ValueError, AttributeError) as exc:
        raise Stop("invalid_url") from exc


def hotdoc_link(href, postcode):
    try:
        p = urlsplit(href)
        if p.hostname not in ("www.hotdoc.com.au", "hotdoc.com.au") or p.username or p.password or p.port:
            return None
        path = re.sub("/+", "/", p.path)
        match = HOTDOC.fullmatch(path)
        if match and match[2] == postcode and p.scheme == "https":
            return "https://www.hotdoc.com.au" + path.rstrip("/")
    except ValueError:
        pass
    return None


def read_public(url, limit):
    """Resolve, reject internal addresses, then pin the approved address while retaining TLS hostname checks."""
    p = urlsplit(url)
    host = p.hostname
    port = 443 if p.scheme == "https" else 80
    addresses = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    if not addresses or any(
        not ipaddress.ip_address(a[4][0]).is_global or ipaddress.ip_address(a[4][0]).is_multicast
        for a in addresses
    ):
        raise Stop("blocked_address")
    addresses.sort(key=lambda x: x[0] != socket.AF_INET)
    addr = addresses[0][4][0]
    conn = (
        http.client.HTTPSConnection(host, timeout=8, context=CONTEXT)
        if p.scheme == "https"
        else http.client.HTTPConnection(host, timeout=8)
    )
    conn._create_connection = lambda _addr, *args, **kwargs: socket.create_connection((addr, port), timeout=8)
    try:
        conn.request(
            "GET",
            p.path or "/",
            headers={
                "User-Agent": UA,
                "Accept": "text/html,text/plain,*/*;q=0.1",
                "Accept-Encoding": "identity",
                "Connection": "close",
            },
        )
        res = conn.getresponse()
        if res.status != 200:
            return res.status, res.getheader("Location", ""), ""
        if res.headers.get_content_type() not in ("text/plain", "text/html", "application/xhtml+xml"):
            raise Stop("unsupported_type")
        if res.getheader("Content-Encoding", "identity").lower() != "identity":
            raise Stop("unsupported_encoding")
        body = res.read(limit + 1)
        if len(body) > limit:
            raise Stop("oversize")
        return 200, "", body.decode("utf-8", "replace")
    finally:
        conn.close()


class Page(HTMLParser):
    BLOCKS = set("title p div br li tr h1 h2 h3 h4 h5 header footer section article option".split())
    SKIP = set("style script svg noscript template".split())

    def __init__(self, html):
        super().__init__()
        self.ignore = 0
        self.lines, self.links = [], []
        self.anchor = None
        self.feed(html)
        self.close()
        self.text = "\n".join(" ".join(x.split()) for x in "".join(self.lines).splitlines() if x.strip())

    def handle_starttag(self, name, attrs):
        att = dict(attrs)
        if name in self.SKIP:
            self.ignore += 1
        if self.ignore:
            return
        if name in self.BLOCKS:
            self.lines.append("\n")
        if name == "a" and att.get("href"):
            self.anchor = [att["href"], ""]
            self.links.append(self.anchor)
        if name == "iframe" and att.get("src"):
            self.links.append([att["src"], ""])

    def handle_data(self, text):
        if not self.ignore:
            self.lines.extend((text, " "))
            if self.anchor:
                self.anchor[1] += text

    def handle_endtag(self, name):
        if name in self.SKIP:
            self.ignore = max(0, self.ignore - 1)
        if name == "a":
            self.anchor = None
        if name in self.BLOCKS:
            self.lines.append("\n")


class Rules:
    """Combine matching groups and use the longest path rule for a query-free URL."""

    def __init__(self, body):
        groups, agents, directives = [], [], []
        for line in body.replace("\ufeff", "").splitlines():
            key, _, val = line.split("#", 1)[0].partition(":")
            key, val = key.strip().lower(), val.strip()
            if key == "user-agent":
                if directives:
                    groups.append((agents, directives))
                    agents, directives = [], []
                agents.append(val.lower())
            elif agents and val and key in {"allow", "disallow", "crawl-delay"}:
                directives.append((key, val))
        groups.append((agents, directives))
        match = [d for a, d in groups if BOT.lower() in a] or [d for a, d in groups if "*" in a]
        self.paths = [(v, k == "allow") for d in match for k, v in d if k in {"allow", "disallow"}]
        self.delay = max(
            [
                float(v)
                for d in match
                for k, v in d
                if k == "crawl-delay" and re.fullmatch(r"[0-9]+(?:[.][0-9]+)?", v)
            ]
            or [0.0]
        )

    def allows(self, url):
        path = urlsplit(url).path
        matches = [(0, True)]
        for value, allow in self.paths:
            pattern = value.removesuffix("$") if value.endswith("$") else value + "*"
            pattern = pattern.replace("[", "[[]").replace("?", "[?]")
            if fnmatch.fnmatchcase(path, pattern):
                matches.append((len(value.rstrip("$").replace("*", "")) + 1, allow))
        return max(matches)[1]


class Fetcher:
    def __init__(self, cache, hours=24):
        self.cache = Path(cache)
        self.cache.mkdir(parents=True, exist_ok=True)
        self.hours = hours
        self.locks = defaultdict(threading.Lock)
        self.delay, self.robots, self.paused = {}, {}, set()

    def _get(self, url, site, robot=False):
        if site in self.paused:
            raise Stop("host_paused")
        when = self.delay.get(site, 0)
        time.sleep(max(0, when - time.monotonic()))
        status, target, body = read_public(url, 512_000 if robot else MAX_BYTES)
        rule = self.robots.get(urlsplit(url).netloc)
        wait = (rule.delay if rule else None) or 1.5
        self.delay[site] = time.monotonic() + max(1.5, wait)
        if status in (429, 503):
            self.paused.add(site)
        return status, target, body

    def allowed(self, url, site):
        p = urlsplit(url)
        if p.netloc not in self.robots:
            target = urlunsplit((p.scheme, p.netloc, "/robots.txt", "", ""))
            rp = Rules("")
            for _ in range(4):
                status, redirect, body = self._get(target, site, True)
                if status in (301, 302, 303, 307, 308) and redirect:
                    target = clean_url(urljoin(target, redirect), site)
                    continue
                if status in (404, 410):
                    rp = Rules("")
                elif status == 200 and "<html" not in body[:600].lower():
                    rp = Rules(body)
                elif status == 200:
                    raise Stop("robots_html_or_challenge")
                else:
                    raise Stop("robots_" + str(status))
                break
            else:
                raise Stop("robots_redirects")
            self.robots[p.netloc] = rp
            delay = rp.delay
            if delay > 30:
                self.paused.add(site)
                raise Stop("long_crawl_delay")
            self.delay[site] = max(self.delay[site], time.monotonic() + delay)
        if not self.robots[p.netloc].allows(url):
            raise Stop("robots_denied")

    def page(self, url):
        url = clean_url(url)
        site = urlsplit(url).hostname.removeprefix("www.")
        f = self.cache / (hashlib.sha256(url.encode()).hexdigest() + ".json")
        with self.locks[site]:
            if f.is_file() and time.time() - f.stat().st_mtime < self.hours * 3600:
                cached = json.loads(f.read_text())
                return cached["url"], Page(cached["html"]), cached["time"]
            for _ in range(5):
                self.allowed(url, site)
                status, nxt, data = self._get(url, site)
                if status in (301, 302, 303, 307, 308) and nxt:
                    target = clean_url(urljoin(url, nxt), site)
                    if url.startswith("https:") and not target.startswith("https:"):
                        raise Stop("tls_downgrade")
                    url = target
                    continue
                if status != 200:
                    raise Stop(f"http_{status}")
                page = Page(data)
                if re.search(
                    r"verify you are human|while your request is being verified|just a moment\.\.\.|checking your browser|cloudflare ray id|security verification|domain (?:is )?for sale|please enable cookies",
                    page.text[:600],
                    re.I,
                ):
                    raise Stop("challenge")
                if len(page.text) < 80:
                    raise Stop("no_visible_text")
                stamp = int(time.time())
                tmp = f.with_suffix(".tmp")
                tmp.write_text(json.dumps({"url": url, "time": stamp, "html": data}, ensure_ascii=False))
                tmp.replace(f)
                return url, page, stamp
            raise Stop("too_many_redirects")


def safe_page(fetch, url):
    try:
        return fetch.page(url)
    except Stop as exc:
        return str(exc)
    except (OSError, http.client.HTTPException, ValueError, UnicodeError, AssertionError) as exc:
        return type(exc).__name__


def collect(fetch, c):
    if not c.get("website"):
        return {"state": "no_site", "pages": []}
    try:
        home = clean_url(c["website"])
    except Stop as exc:
        return {"state": str(exc), "pages": []}
    site = urlsplit(home).hostname.removeprefix("www.")
    pages, choices, hot, failures = [], {}, set(), []
    if c.get("feesUrl"):
        try:
            choices[clean_url(c["feesUrl"], site)] = 0
        except Stop:
            failures.append("invalid_fee_link")
    result = safe_page(fetch, home)
    if isinstance(result, str):
        failures.append(result)
    else:
        url, parsed, stamp = result
        pages.append((url, parsed.text, stamp))
        for link, label in parsed.links:
            hd = hotdoc_link(link, c["postcode"])
            if hd:
                hot.add(hd)
            if not link or link.startswith(("#", "?", "mailto:", "tel:", "javascript:")):
                continue
            try:
                u = clean_url(urljoin(url, link), site)
            except (Stop, ValueError):
                continue
            if u.rstrip("/") in (url.rstrip("/"), home.rstrip("/")):
                continue
            text = (label + " " + urlsplit(u).path).replace("-", " ").replace("_", " ")
            if (
                not PROFILE.search(urlsplit(u).path)
                and not EXCLUDE.search(text)
                and (FEE.search(text) or INFO.search(text))
            ):
                choices[u] = min(choices.get(u, 3), 1 if FEE.search(text) else 2)
    for u in sorted(choices, key=lambda k: (choices[k], len(k)))[:2]:
        if u.rstrip("/") == home.rstrip("/") or (
            not pages and failures and failures[0] in ("challenge", "http_403", "http_429", "host_paused")
        ):
            continue
        result = safe_page(fetch, u)
        if isinstance(result, str):
            failures.append(result)
            continue
        url, parsed, stamp = result
        if not any(p[0] == url for p in pages):
            pages.append((url, parsed.text, stamp))
        for link, _ in parsed.links:
            hd = hotdoc_link(link, c["postcode"])
            if hd:
                hot.add(hd)
        if choices[u] < 2 and re.search(r"\b(?:bulk.?bill|mixed.?bill|private.?bill)", parsed.text, re.I):
            break
    return {
        "state": "read" if pages else failures[0] if failures else "no_page",
        "pages": pages,
        "hotdoc": sorted(hot),
        "errors": failures,
    }


def collect_all(clinics, fetcher, workers=10):
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(max(workers, 1), 16)) as pool:
        futures = {pool.submit(collect, fetcher, c): c for c in clinics}
        for future in concurrent.futures.as_completed(futures):
            yield futures[future], future.result()
