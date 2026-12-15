import { after } from "next/server";

type Result = { total: number; alternatives?: unknown[] };
type Transport = "mcp" | "rest_get" | "rest_post" | "directory_get";

// Classification only. Never forward the request, user agent, IP, search or clinic.
function clientKind(ua: string) {
  if (/TrueBulkBill-Clinic-Search\//i.test(ua)) return "skill";
  if (/ChatGPT-User|ChatGPT\//i.test(ua)) return "chatgpt";
  if (/Claude-User|Claude-SearchBot|Claude\//i.test(ua)) return "claude";
  if (/Gemini\//i.test(ua)) return "gemini";
  if (/Perplexity-User/i.test(ua)) return "perplexity";
  return "unknown";
}

export function countLookup(req: Request, transport: Transport, result: Result) {
  const key = process.env.POSTHOG_PROJECT_TOKEN;
  const endpoint = process.env.POSTHOG_HOST || "https://us.i.posthog.com";
  if (!key || endpoint !== "https://us.i.posthog.com" || process.env.VERCEL_ENV !== "production") return;
  const url = new URL(req.url);
  const headers = req.headers;
  const ua = headers.get("user-agent") || "";
  if (!/^(www\.)?truebulkbill\.com\.au$/.test(url.hostname) ||
      headers.get("sec-gpc") === "1" || headers.get("dnt") === "1" ||
      headers.get("x-directory-test") === "1" || url.searchParams.has("qa") || url.searchParams.has("test") ||
      /bot|spider|crawler|headless|playwright|lighthouse|uptimerobot|vercel-screenshot/i.test(ua) ||
      /prefetch|prerender/i.test([headers.get("purpose"), headers.get("sec-purpose")].join(" "))) return;

  const properties = {
    version: "lookup_v1", transport, client_hint: clientKind(ua),
    outcome: result.alternatives?.length ? "ambiguous" : result.total === 0 ? "empty" : "matched",
    $host: "truebulkbill.com.au", $process_person_profile: false, $geoip_disable: true, $ip: null,
  };
  // One count per valid search. This shared non-person key must not be used as a visitor ID.
  after(async () => {
    try {
      await fetch(endpoint + "/batch/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: key, batch: [{
          event: "directory_lookup", distinct_id: "directory-service", properties,
        }] }),
        signal: AbortSignal.timeout(3000),
      });
    } catch { /* Analytics is best effort. No request details in logs. */ }
  });
}
