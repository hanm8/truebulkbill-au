import { LOCALITY_LABELS } from "@/lib/clinics";

export const dynamic = "force-static";

// The same cacheable list for every search. No typed text or user location.
export function GET() {
  return Response.json(LOCALITY_LABELS, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}
