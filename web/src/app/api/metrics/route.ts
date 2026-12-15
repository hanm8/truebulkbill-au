import { dimensions, events } from "@/lib/measurement";

export async function POST(req: Request) {
  const key = process.env.POSTHOG_PROJECT_TOKEN;
  const empty = () => new Response(null, { status: 204 });
  if (!key || req.headers.get("origin") !== new URL(req.url).origin ||
      req.headers.get("sec-gpc")==="1" || req.headers.get("dnt")==="1" ||
      /bot|spider|crawler|headless|playwright/i.test(req.headers.get("user-agent") || "") ||
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length") || 9999)>1024) return empty();
  try {
    const data = await req.json();
    if (!events.includes(data.event) || typeof data.sid !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(data.sid)) return empty();
    const fields = Object.fromEntries(Object.entries(dimensions)
      .filter(([k, values]) => (values as readonly string[]).includes(data[k]))
      .map(([k]) => [k,data[k]]));
    if (!fields.page) return empty();
    const result = await fetch("https://us.i.posthog.com/i/v0/e/", {
      method:"POST", headers:{"Content-Type":"application/json"}, signal:AbortSignal.timeout(3000),
      body:JSON.stringify({api_key:key,event:data.event,properties:{
        ...fields, distinct_id:data.sid, $session_id:data.sid, $process_person_profile:false,
        $geoip_disable:true, $ip:null, $host:"truebulkbill.com.au",
        $pathname:"/"+fields.page, $current_url:"https://truebulkbill.com.au/"+fields.page,
        $device_type:fields.device==="mobile"?"Mobile":"Desktop",
        $referring_domain:fields.source, version:"finder_v1"
      }})
    });
    if (!result.ok) return new Response(null,{status:502});
  } catch { return new Response(null,{status:400}); }
  return empty();
}
