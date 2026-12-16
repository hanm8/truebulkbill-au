import { isbot } from "isbot";
import { automated, dimensions, events } from "@/lib/measurement";

function buildEvent(data: Record<string, unknown>, test: boolean) {
  if (
    !data ||
    typeof data.event !== "string" ||
    !(events as readonly string[]).includes(data.event) ||
    typeof data.sid !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(data.sid)
  )
    return null;

  const fields: Record<string, string> = {};
  for (const [key, allowed] of Object.entries(dimensions)) {
    const value = data[key];
    if (typeof value === "string" && (allowed as readonly string[]).includes(value)) fields[key] = value;
  }
  if (!fields.page) return null;
  const domains: Record<string, string> = {
    google: "google.com", reddit: "reddit.com", bing: "bing.com", duckduckgo: "duckduckgo.com",
    internal: "truebulkbill.com.au",
  };
  const domain = domains[fields.source];
  return {
    event: test ? "directory_delivery_check" : data.event,
    distinct_id: data.sid,
    properties: {
      ...(test ? { checked_event: data.event, is_test: true } : {}),
      ...fields,
      $session_id: data.sid,
      $process_person_profile: false,
      $geoip_disable: true,
      $ip: null,
      $host: "truebulkbill.com.au",
      $pathname: "/" + fields.page,
      $current_url: "https://truebulkbill.com.au/" + fields.page,
      $device_type: fields.device === "mobile" ? "Mobile" : "Desktop",
      $referring_domain: domain ?? (fields.source === "direct" ? "$direct" : fields.source),
      ...(domain && fields.attribution === "referrer" ? { $referrer: "https://" + domain + "/" } : {}),
      ...(fields.attribution === "utm" || fields.attribution === "ad_click"
        ? { utm_source: fields.source, utm_medium: fields.medium } : {}),
      attribution_version: fields.attribution ? "v2" : "legacy",
      version: test ? "qa" : "finder_v1",
    },
  };
}

export async function POST(req: Request) {
  const key = process.env.POSTHOG_PROJECT_TOKEN;
  const host = process.env.POSTHOG_HOST || "https://us.i.posthog.com";
  const empty = () => new Response(null, { status: 204 });
  if (
    !key ||
    (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") ||
    !/^(www\.)?truebulkbill\.com\.au$/.test(new URL(req.url).hostname) ||
    host !== "https://us.i.posthog.com" ||
    req.headers.get("origin") !== new URL(req.url).origin ||
    req.headers.get("sec-gpc") === "1" ||
    req.headers.get("dnt") === "1" ||
    /prefetch|prerender/i.test([req.headers.get("purpose"), req.headers.get("sec-purpose")].join(" ")) ||
    automated(req.headers.get("user-agent") || "") ||
    isbot(req.headers.get("user-agent") || "") ||
    new URL(req.url).searchParams.has("qa") || new URL(req.url).searchParams.has("test") ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length") || Infinity) > 6144
  )
    return empty();

  try {
    const body = await req.json();
    const items = Array.isArray(body?.batch) ? body.batch : [body];
    if (items.length < 1 || items.length > 12) return empty();
    // A QA request must never generate pageviews or conversions.
    const test = req.headers.get("x-directory-test") === "1";
    const batch = items.map((item: Record<string, unknown>) => buildEvent(item, test)).filter(Boolean);
    if (!batch.length) return empty();
    const result = await fetch(host + "/batch/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(3500),
      body: JSON.stringify({ api_key: key, batch }),
    });
    if (!result.ok) return new Response(null, { status: 502 });
    return test ? new Response(null, { status: 204, headers: { "X-Directory-Delivered": "1" } }) : empty();
  } catch {
    return new Response(null, { status: 400 });
  }
}
