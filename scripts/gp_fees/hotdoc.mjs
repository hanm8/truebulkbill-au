import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { resolve } from "node:path";

const origin = "https://www.hotdoc.com.au";
export function validUrl(value) {
  try {
    const u = new URL(value);
    return (
      u.origin === origin &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      /^\/medical-centres\/[a-z0-9-]+-VIC-\d{4}\/[a-z0-9-]+\/doctors$/.test(u.pathname)
    );
  } catch {
    return false;
  }
}

// Match robots rules for the ordinary wildcard user agent. Fail closed on ambiguity.
export function robotsAllowed(body, path, userAgent = "Mozilla/5.0") {
  const groups = [];
  let current = null;
  for (const line of body.split(/\r?\n/)) {
    const match = line.replace(/#.*/, "").match(/^\s*([^:]+):\s*(.*?)\s*$/);
    if (!match) continue;
    const key = match[1].toLowerCase(),
      value = match[2];
    if (key === "user-agent") {
      if (!current || current.rules.length) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
    } else if (current && (key === "allow" || key === "disallow")) {
      current.rules.push({ allow: key === "allow", value });
    }
  }
  const ua = userAgent.toLowerCase();
  const score = (g) => Math.max(-1, ...g.agents.map((a) => (a === "*" ? 0 : ua.includes(a) ? a.length : -1)));
  const specificity = Math.max(-1, ...groups.map(score));
  const selected = groups.filter((g) => score(g) === specificity && specificity >= 0);
  let best = -1,
    allowed = true;
  for (const rule of selected.flatMap((g) => g.rules)) {
    if (!rule.value) continue;
    const end = rule.value.endsWith("$");
    const pattern = (end ? rule.value.slice(0, -1) : rule.value)
      .split("*")
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    let matches = false;
    try {
      matches = new RegExp("^" + pattern + (end ? "$" : "")).test(path);
    } catch {
      return false;
    }
    const specificity = rule.value.replace(/[*$]/g, "").length;
    if (matches && (specificity > best || (specificity === best && rule.allow))) {
      best = specificity;
      allowed = rule.allow;
    }
  }
  return allowed;
}

const normal = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const digits = (s) => String(s || "").replace(/\D/g, "");
export function classifyPolicy(value) {
  const s = String(value || "")
    .toLowerCase()
    .replace(/\bprivate fees (?:will )?apply to non[- ]medicare (?:card )?holders[.]?/g, "");
  if (
    /\b(?:dr\.? |doctor [a-z]|in the future|starting|from \d|from next|will (?:be )?bulk|vaccin\w+|pathology|procedures?)\b/.test(
      s,
    )
  )
    return "unknown";
  if (!s) return "unknown";
  const bulk = /\bbulk[ -]?bill(?:ing|ed|s)?\b/.test(s);
  const privateBilling = /\bprivate[ -]bill(?:ing|ed|s)?\b|\bprivately billed\b/.test(s);
  if (bulk && /\b(no|not|never|no longer|do not|don.t)\s+(?:currently\s+)?bulk[ -]?bill/.test(s))
    return privateBilling ? "private" : "unknown";
  if (
    bulk &&
    (privateBilling ||
      /\b(only|select|selected|children|pension(?:er)?s?|concession|health ?care|dva|under \d+|weekdays?|weekends?|walk.ins?|scheduled|conditions|some|most|may|sometimes|except|exclusions|gap|fees apply|mixed)\b/.test(
        s,
      ))
  )
    return "conditional";
  if (
    bulk &&
    /\b(?:all|every)\s+(?:eligible |valid |our |standard |gp )*(?:medicare|patients?|consultations?)\b|\b(?:fully|100\s*%)\s+bulk[ -]?bill/.test(
      s,
    ) &&
    !/\b(may|might|not|except|unless|subject to|fee|fees|gap)\b/.test(s)
  )
    return "all";
  if (privateBilling && !bulk) return "private";
  return "unknown";
}

export function evaluateEvidence(input, evidence) {
  const name = normal(input.name),
    heading = normal(evidence.heading);
  const address = normal(evidence.address);
  const postcode = String(input.postcode || "");
  const number = String(input.address || "").match(/^\s*(\d+)[a-z]?\b/i)?.[1];
  const phone = digits(input.phone).slice(-9);
  const pagePhone = digits(evidence.phone).slice(-9);
  const streetMatch =
    !!number &&
    normal(input.address).split(" ").length >= 3 &&
    new RegExp("(?:^| )" + number + "(?: |$)").test(address) &&
    normal(input.address)
      .split(" ")
      .slice(1, 3)
      .every((part) => address.split(" ").includes(part));
  const phoneMatch = phone.length === 9 && phone === pagePhone;
  if (
    !name ||
    !heading ||
    heading !== name ||
    !/^\d{4}$/.test(postcode) ||
    !new RegExp("(?:^| )" + postcode + "(?: |$)").test(address) ||
    !(streetMatch || phoneMatch)
  )
    return { status: "identity_mismatch", billing: "unknown" };
  const billing = classifyPolicy(evidence.policy);
  return { status: billing === "unknown" ? "no_policy" : "ok", billing };
}

// Only rendered, visible text in a Billing Policy section or a clinic announcement
// is eligible. Ignore biographies even if a doctor uses a policy heading.
export async function readEvidence(page) {
  return page.evaluate(() => {
    const visible = (el) => !!el && !!el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
    const txt = (el) => (visible(el) ? (el.innerText || "").trim() : "");
    const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(visible);
    const h1 = headings.find((el) => el.tagName === "H1");
    const doctorHeading = headings.find((el) =>
      /^(?:(?:our )?(?:doctors|practitioners)(?:\s+(?:at|and|of)\b.*)?|book appointments)$/i.test(txt(el)),
    );
    const beforeDoctors = (el) =>
      !doctorHeading || !!(el.compareDocumentPosition(doctorHeading) & Node.DOCUMENT_POSITION_FOLLOWING);
    const personal =
      "article, [class*=doctor-bio], [class*=practitioner-bio], [class*=doctor-profile], [class*=practitioner-profile], [class*=doctor-card], [class*=practitioner-card]";
    const sections = headings.filter(
      (el) =>
        /^billing policy\s*:?$/i.test(txt(el)) &&
        !el.closest(personal) &&
        (beforeDoctors(el) ||
          Number(el.tagName[1]) <= Number(doctorHeading.tagName[1]) ||
          (el.closest("section") && el.closest("section") !== doctorHeading.closest("section"))),
    );
    let policy = "";
    if (sections.length === 1) {
      const head = sections[0];
      let sibling = head.nextElementSibling;
      if (!sibling && head.parentElement?.matches("header")) sibling = head.parentElement.nextElementSibling;
      for (let i = 0; sibling && i < 5; i++, sibling = sibling.nextElementSibling) {
        if (
          sibling.matches("h1,h2,h3,h4,h5,h6,section," + personal) ||
          sibling.querySelector("h1,h2,h3,h4,h5,h6," + personal)
        )
          break;
        policy += " " + txt(sibling);
      }
      policy = policy.trim();
      if (policy.length > 1500) return { heading: txt(h1), address: "", phone: "", policy: "" };
    }
    if (!policy && !sections.length) {
      const announcement = [
        ...document.querySelectorAll('[role="alert"], .clinic-announcement, .practice-announcement'),
      ].find(
        (el) =>
          visible(el) &&
          beforeDoctors(el) &&
          /\b(clinic|practice|we)\b/i.test(txt(el)) &&
          /\b(bulk bill|bulk-bill|private bill|private-bill|privately billed)/i.test(txt(el)),
      );
      if (announcement && !announcement.closest(personal) && txt(announcement).length <= 1500)
        policy = txt(announcement);
    }
    const address = [
      ...document.querySelectorAll(
        'address, [itemprop="address"], [class*=practice-address], [class*=clinic-address], a[href*="google.com/maps"]',
      ),
    ].find(visible);
    const phone = [...document.querySelectorAll('a[href^="tel:"]')].find(visible);
    return { heading: txt(h1), address: txt(address), phone: txt(phone) || phone?.getAttribute("href") || "", policy };
  });
}

export async function runAuthorized(rows) {
  const moduleName = process.env.PLAYWRIGHT_MODULE || "playwright";
  const { chromium } = await import(moduleName);
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}),
  });
  const results = [];
  let stopped = false,
    last = 0;
  try {
    const context = await browser.newContext({ acceptDownloads: false, serviceWorkers: "block" });
    const page = await context.newPage();
    const userAgent = await page.evaluate(() => navigator.userAgent);
    let target = "";
    await context.route("**/*", async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      const topLevel = req.isNavigationRequest();
      const allowed = topLevel
        ? req.url() === target && validUrl(target) && req.frame() === page.mainFrame()
        : ["script", "stylesheet", "xhr", "fetch"].includes(req.resourceType()) &&
          u.protocol === "https:" &&
          !u.port &&
          !u.username &&
          !u.password &&
          (u.hostname === "hotdoc.com.au" || u.hostname.endsWith(".hotdoc.com.au"));
      if (stopped || !allowed || req.method() !== "GET") return route.abort();
      try {
        // The browser renders the public page. No direct API queries or session sign-ins.
        const response = await route.fetch({ maxRedirects: 0, timeout: 20000 });
        const code = response.status();
        if (code === 403 || code === 429 || (topLevel && code >= 300 && code < 400)) stopped = true;
        if (stopped || (code >= 300 && code < 400)) return route.abort();
        await route.fulfill({ response });
      } catch {
        await route.abort().catch(() => {});
      }
    });
    for (const row of rows) {
      const result = {
        key: row.key,
        hotdocUrl: row.hotdocUrl,
        checkedAt: new Date().toISOString(),
        status: "unavailable",
        billing: "unknown",
      };
      if (stopped) {
        results.push(result);
        continue;
      }
      if (!validUrl(row.hotdocUrl)) {
        results.push(result);
        continue;
      }
      try {
        await delay(Math.max(0, 5000 - (Date.now() - last)));
        last = Date.now();
        const robots = await fetch(origin + "/robots.txt", {
          redirect: "error",
          headers: { "User-Agent": userAgent },
          signal: AbortSignal.timeout(15000),
        });
        if (!robots.ok) {
          stopped = true;
          result.status = "blocked";
          results.push(result);
          continue;
        }
        const rules = await robots.text();
        if (!robotsAllowed(rules, new URL(row.hotdocUrl).pathname, userAgent)) {
          stopped = true;
          result.status = "blocked";
          results.push(result);
          continue;
        }
        // Space the page request after the robots request as well.
        await delay(5000);
        last = Date.now();
        await context.clearCookies();
        target = row.hotdocUrl;
        const response = await page.goto(row.hotdocUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
        const status = response?.status();
        await page
          .locator("h1")
          .first()
          .waitFor({ state: "visible", timeout: 8000 })
          .catch(() => {});
        await page
          .getByText(/^billing policy *:?$/i)
          .first()
          .waitFor({ state: "visible", timeout: 3000 })
          .catch(() => {});
        const body = await page.locator("body").innerText({ timeout: 5000 });
        if (
          stopped ||
          status === 403 ||
          status === 429 ||
          /captcha|verify you are human|checking your browser|access denied|unusual traffic/i.test(body.slice(0, 3000))
        ) {
          stopped = true;
          result.status = "blocked";
        } else if (status && status >= 200 && status < 300 && page.url() === row.hotdocUrl) {
          Object.assign(result, evaluateEvidence(row, await readEvidence(page)));
        }
      } catch {
        if (stopped) result.status = "blocked";
      }
      result.checkedAt = new Date().toISOString();
      results.push(result);
    }
    await context.close();
  } finally {
    await browser.close();
  }
  return results;
}

async function main(args) {
  const input = args[args.indexOf("--input") + 1],
    output = args[args.indexOf("--out") + 1];
  if (
    !args.includes("--input") ||
    !args.includes("--out") ||
    !input ||
    !output ||
    input.startsWith("--") ||
    output.startsWith("--")
  )
    throw new Error("Usage: node hotdoc.mjs --input file.json --out new-file.json [--authorized]");
  const rows = JSON.parse(await readFile(input, "utf8"));
  if (
    !Array.isArray(rows) ||
    rows.some((r) => !r || typeof r.key !== "string" || !r.name || !r.postcode || !r.address || !validUrl(r.hotdocUrl))
  )
    throw new Error("Input must be an array of clinic records with valid HotDoc URLs.");
  if (!args.includes("--authorized")) {
    process.stdout.write("Dry run: " + rows.length + " valid records. No network requests made.\n");
    return;
  }
  const results = await runAuthorized(rows);
  await writeFile(output, JSON.stringify(results, null, 2), { mode: 0o600, flag: "wx" });
  process.stdout.write("Wrote " + results.length + " private results.\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(() => {
    process.stderr.write(
      "HotDoc adapter failed. Check arguments, input, browser installation and output permissions.\n",
    );
    process.exitCode = 1;
  });
}
