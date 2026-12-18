import { automated, dimensions, type Fields, type Metric } from "./measurement";

type Attribution = Pick<Fields, "source" | "medium" | "attribution">;
type Visit = Attribution & { sid: string; touched: number };
let visit: Visit | undefined;
const visitKey = "tbb.visit.v2";
const timeout = 30 * 60 * 1000;

function classify(host: string): Fields["source"] {
  if (!host) return "direct";
  if (/^(www\.)?truebulkbill\.com\.au$/.test(host)) return "internal";
  if (/(^|\.)(reddit\.com|redd\.it|redditmedia\.com|com\.reddit\.frontpage)$/.test(host)) return "reddit";
  if (/(^|\.)(chatgpt\.com|chat\.openai\.com|claude\.ai|gemini\.google\.com|perplexity\.ai)$/.test(host)) return "ai";
  if (/^(www\.|m\.)?google\.(com|com\.au|co\.nz|co\.uk|ca|de|fr|co\.in|co\.jp|com\.sg)$/.test(host)
      || host === "com.google.android.googlequicksearchbox") return "google";
  if (/(^|\.)bing\.com$/.test(host)) return "bing";
  if (/(^|\.)duckduckgo\.com$/.test(host)) return "duckduckgo";
  return "other";
}

function entry(): Attribution {
  const params = new URLSearchParams(location.search);
  const tag = params.get("utm_source")?.trim().toLowerCase();
  const hasAdClick = params.get("gclid") || params.get("gbraid") || params.get("wbraid");
  if (tag) {
    const source = dimensions.source.find(s => s === tag && !["direct","internal"].includes(s)) || classify(tag);
    const medium = dimensions.medium.find(m => m === params.get("utm_medium")?.toLowerCase()) ??
      (source === "google" && hasAdClick ? "cpc" : undefined);
    return { source, attribution: "utm", medium };
  }
  if (hasAdClick)
    return { source: "google", attribution: "ad_click", medium: "cpc" };
  let host = "";
  try { host = new URL(document.referrer).hostname; } catch { /* Absent or withheld. */ }
  if (!host && /\bReddit\//i.test(navigator.userAgent)) return { source: "reddit", attribution: "app" };
  if (!host && /\bGSA\//i.test(navigator.userAgent)) return { source: "google", attribution: "app" };
  return { source: classify(host), attribution: host ? "referrer" : "missing" };
}

function currentVisit(now: number): Visit {
  if (!visit || now - visit.touched >= timeout) {
    const incoming = visit ? { source: "direct", attribution: "missing" } as const : entry();
    const resume = !visit && (incoming.source === "internal" ||
      (window.performance?.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload");
    visit = { ...incoming, sid: crypto.randomUUID(), touched: now };
    if (resume) {
      try {
        const prev = JSON.parse(window.sessionStorage.getItem(visitKey) || "null");
        if (prev && now >= prev.touched && now - prev.touched < timeout &&
            typeof prev.sid === "string" && /^[0-9a-f-]{36}$/.test(prev.sid) &&
            dimensions.source.includes(prev.source) && dimensions.attribution.includes(prev.attribution)) {
          visit = { sid: prev.sid, touched: now, source: prev.source, attribution: prev.attribution,
            medium: dimensions.medium.find(m => m === prev.medium) };
        }
      } catch { /* In-memory fallback. */ }
    }
  }
  visit.touched = now;
  try { window.sessionStorage.setItem(visitKey, JSON.stringify(visit)); } catch { /* Storage disabled. */ }
  return visit;
}

type Payload = Fields & { event: Metric; sid: string };
let queue: Payload[] = [];
let timer: number | undefined;

// Explicit operator opt-out survives navigation, new tabs and browser restarts.
// Store only a local suppression flag. Never mark an ordinary visit as a known bot.
function testing() {
  const params = new URLSearchParams(location.search);
  const qa = params.get("qa");
  try {
    if (qa === "1") window.localStorage?.setItem("tbb.exclude", "1");
    if (qa === "0") window.localStorage?.removeItem("tbb.exclude");
    if (window.localStorage?.getItem("tbb.exclude") === "1") {
      visit = undefined;
      window.sessionStorage?.removeItem(visitKey);
      return true;
    }
  } catch { /* Tab suppression can still work. */ }
  try {
    if (qa !== null || params.has("test")) {
      visit = undefined;
      window.sessionStorage?.removeItem(visitKey);
    }
    if (params.has("test") || qa === "1") window.sessionStorage?.setItem("tbb.test", "1");
    if (qa === "0") window.sessionStorage?.removeItem("tbb.test");
    if (window.sessionStorage?.getItem("tbb.test") === "1") return true;
  } catch { /* URL-based suppression also works without storage. */ }
  return /[?&](qa|test)(=|&|$)/i.test(location.search);
}

// Keep the firewall clearance on our own host. Send no path or query in Referer.
// A no-referrer POST can send Origin: null, which our API correctly rejects.
function sendMetrics(payload: unknown, diagnostic = false) {
  return fetch("/api/metrics", {
    method: "POST",
    mode: "same-origin",
    credentials: "same-origin",
    referrerPolicy: "origin",
    redirect: "error",
    keepalive: true,
    headers: diagnostic
      ? { "Content-Type": "application/json", "X-Directory-Test": "1" }
      : { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// One explicit operator check, with a new random ID and no visitor context.
export async function checkDelivery() {
  if (location.search !== "?test=delivery" || navigator.doNotTrack === "1" ||
      ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)) return "Disabled";
  const response = await sendMetrics({ event: "$pageview", page: "home", sid: crypto.randomUUID() }, true);
  return response.headers.get("X-Directory-Delivered") === "1" ? "QA delivered" : "Not delivered (" + response.status + ")";
}

function flush() {
  if (!queue.length) return;
  window.clearTimeout(timer);
  window.removeEventListener("pagehide", flush);
  document.removeEventListener("visibilitychange", flush);
  const batch = queue;
  queue = [];
  timer = undefined;
  if (testing()) return;
  try {
    void sendMetrics(batch.length === 1 ? batch[0] : { batch }).catch(() => {});
  } catch {
    /* The directory works without analytics. */
  }
}

// Only broad, public content types reach analytics. Never include the
// clinic, postcode, patient selection, eligibility details or fee quote.
function pageKind(parts: string[]): NonNullable<Fields["page"]> {
  if (!parts.length) return "home";
  if (parts[0] === "clinic") return "clinic";
  if (["privacy", "terms"].includes(parts[0])) return "policy";
  if (parts[0] === "tools") return "tool";
  if (parts[0] === "guides") {
    if (parts[1] === "who-is-eligible-for-bulk-billing") return "eligibility_guide";
    if (parts[1] === "mixed-billing-vs-bulk-billing") return "billing_comparison";
    return "guide";
  }
  if (parts[2] === "bulk-billing-gp") return "gp_area";
  return parts.length > 1 ? "local" : "directory";
}

export function track(event: Metric, fields: Fields = {}) {
  try {
    if (
      !/^(www\.)?truebulkbill\.com\.au$/.test(location.hostname) ||
      location.pathname.startsWith("/practice") ||
      navigator.doNotTrack === "1" ||
      ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl) ||
      testing() ||
      navigator.webdriver ||
      automated(navigator.userAgent)
    )
      return;
    const { sid, source, attribution, medium } = currentVisit(Date.now());
    const parts = location.pathname.split("/").filter(Boolean);
    const locale = parts[0] === "zh" ? "zh" : "en";
    if (locale === "zh") parts.shift();
    const page = pageKind(parts);
    queue.push({
      event,
      sid,
      page,
      locale,
      source,
      attribution,
      medium,
      device: innerWidth < 768 ? "mobile" : "desktop",
      ...fields,
    });
    // Group the visibility callbacks for one screen. Flush immediately on navigation or a tap.
    if (queue.length >= 12 || !["clinic_action_seen", "clinic_card_seen", "scroll_depth"].includes(event)) {
      flush();
    } else if (timer === undefined) {
      timer = window.setTimeout(flush, 80);
      window.addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", flush);
    }
  } catch {
    /* Analytics must never block a clinic action. */
  }
}
