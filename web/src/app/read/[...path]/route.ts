import { directoryMarkdown } from "@/lib/directory-markdown";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{path: string[]}> }) {
  const page = directoryMarkdown((await params).path);
  const headers = new Headers({
    "Content-Type": "text/markdown; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex",
    "X-Content-Type-Options": "nosniff",
  });
  if (!page) return new Response("Not found", { status: 404, headers });
  headers.set("Link", "<" + page.source + '>; rel="canonical"');
  return new Response(page.body, { headers });
}
