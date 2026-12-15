import type { Fields, Metric } from "./measurement";

let sid = "",
  touched = 0,
  source: Fields["source"];
type Payload = Fields & { event: Metric; sid: string };
let queue: Payload[] = [];
let timer: number | undefined;

function flush() {
  if (!queue.length) return;
  window.clearTimeout(timer);
  window.removeEventListener("pagehide", flush);
  document.removeEventListener("visibilitychange", flush);
  const batch = queue;
  queue = [];
  timer = undefined;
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

export function track(event: Metric, fields: Fields = {}) {
  try {
    if (
      !/^(www\.)?truebulkbill\.com\.au$/.test(location.hostname) ||
      location.pathname.startsWith("/practice") ||
      navigator.doNotTrack === "1" ||
      ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl) ||
      navigator.webdriver ||
      /bot|spider|crawler|headless/i.test(navigator.userAgent) ||
      /[?&](qa|test)=/i.test(location.search)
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
    const page = !parts.length
      ? "home"
      : parts[0] === "clinic"
        ? "clinic"
        : ["privacy", "terms"].includes(parts[0])
          ? "policy"
          : parts[0] === "tools"
            ? "tool"
            : parts[0] === "guides"
              ? "guide"
              : parts.length > 1
                ? "local"
                : "directory";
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
