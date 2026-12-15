import { countLookup } from "@/lib/agent-usage";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { agentSearch, citationRule, description, searchInput } from "@/lib/agent-search";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== "https://truebulkbill.com.au" && origin !== "https://www.truebulkbill.com.au") {
    return new Response(null, { status: 403 });
  }
  if (Number(request.headers.get("content-length")) > 65536) return new Response(null, { status: 413 });
  // A stateless server per request keeps unrelated callers and their inputs isolated.
  const server = new McpServer({ name: "truebulkbill", version: "1.0.0" }, { instructions: citationRule });
  server.registerTool("search_clinics", {
    title: "Search TrueBulkBill Australia", description, inputSchema: searchInput,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, args => {
    const result = agentSearch(args);
    if (result.error !== undefined) return { isError: true, content: [{ type: "text", text: result.error }] };
    countLookup(request, "mcp", result);
    return { structuredContent: result, content: [{ type: "text", text: JSON.stringify(result) }] };
  });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, enableJsonResponse: true, maxRequestBodySize: 65536,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } finally {
    await server.close();
  }
}

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
