import { countLookup } from "@/lib/agent-usage";
import { agentSearch, searchInput } from "@/lib/agent-search";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return Response.json({ error: "Send application/json." }, { status: 415, headers });
  }
  if (Number(request.headers.get("content-length")) > 4096) return new Response(null, { status: 413, headers });
  const reader = request.body?.getReader();
  const buffer = new Uint8Array(4096);
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.byteLength > buffer.length) {
      await reader.cancel();
      return new Response(null, { status: 413, headers });
    }
    buffer.set(value, size);
    size += value.byteLength;
  }
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(buffer.subarray(0, size)));
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400, headers });
  }
  const input = searchInput.safeParse(body);
  if (!input.success) {
    return Response.json({ error: "Invalid search. See /AGENTS.md.", fields: input.error.issues.map(i => i.path[0] ?? "body") }, { status: 400, headers });
  }
  const data = agentSearch(input.data);
  if (data.error !== undefined) return Response.json(data, { status: 400, headers });
  countLookup(request, "rest_post", data);
  return Response.json(data, { headers });
}

// Link-only clients can read public area results. Keep personal filters out of URLs.
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const headers = { "Cache-Control": "private, no-store" };
  const keys = ["q", "state", "category", "lang", "limit", "radiusKm"];
  if ([...params.keys()].some(k => !keys.includes(k) || params.getAll(k).length > 1)) {
    return Response.json({ error: "Use POST with JSON for filters. See /AGENTS.md." }, { status: 400, headers });
  }
  const input = searchInput.safeParse(Object.fromEntries([...params].map(([k,v]) =>
    [k, k === "limit" || k === "radiusKm" ? Number(v) : v]
  )));
  if (!input.success) return Response.json({ error: "Invalid search. See /AGENTS.md." }, { status: 400, headers });
  const data = agentSearch(input.data);
  if (data.error !== undefined) return Response.json(data, { status: 400, headers });
  countLookup(request, "rest_get", data);
  return Response.json(data, { headers });
}
