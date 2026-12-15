import type { Fields, Metric } from "./measurement";

let sid = "",
  touched = 0,
  source: Fields["source"];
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
    if (window.localStorage?.getItem("tbb.exclude") === "1") return true;
  } catch { /* URL-based suppression also works without storage. */ }
  return /[?&](qa|test)=/i.test(location.search);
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
    void fetch("/api/metrics", {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(batch.length === 1 ? batch[0] : { batch }),
    }).catch(() => {});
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
      navigator.webdriver ||
      /bot|spider|crawler|headless|playwright|lighthouse|pagespeed|screenshot|synthetic|pingdom|chatgpt-user|claude-user|perplexity-user/i.test(navigator.userAgent) ||
      testing()
    )
      return;
    const now = Date.now();
    if (!sid || now - touched > 1800000) {
      sid = crypto.randomUUID();
      const host = document.referrer ? new URL(document.referrer).hostname : "";
      source = !host
        ? "direct"
        : host === location.hostname
          ? "internal"
          : /(^|\.)(chatgpt\.com|chat\.openai\.com|claude\.ai|gemini\.google\.com|perplexity\.ai)$/.test(host)
            ? "ai"
          : /(^|\.)google\.com(\.au)?$/.test(host)
            ? "google"
            : /(^|\.)bing\.com$/.test(host)
              ? "bing"
              : /(^|\.)duckduckgo\.com$/.test(host)
                ? "duckduckgo"
                : "other";
    }
    touched = now;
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
