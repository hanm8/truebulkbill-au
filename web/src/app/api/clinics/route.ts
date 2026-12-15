import { NextRequest, NextResponse } from "next/server";
import { searchClinics } from "@/lib/clinics";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || searchParams.get("suburb") || undefined;
  const state = searchParams.get("state") || undefined;
  const category = searchParams.get("category") || undefined;
  const bulkOnly = searchParams.get("bulkOnly") === "true" || searchParams.get("bulkOnly") === "1";
  const chineseOnly = searchParams.get("chineseOnly") === "true" || searchParams.get("chineseOnly") === "1";
  const weekendOnly = searchParams.get("weekendOnly") === "true" || searchParams.get("weekendOnly") === "1";
  const onlineBookingOnly =
    searchParams.get("onlineBookingOnly") === "true" || searchParams.get("onlineBookingOnly") === "1";
  const latStr = searchParams.get("lat");
  const lngStr = searchParams.get("lng");
  const radiusStr = searchParams.get("radiusKm");
  const limitStr = searchParams.get("limit");

  const lat = latStr ? Number(latStr) : undefined;
  const lng = lngStr ? Number(lngStr) : undefined;
  const radiusKm = radiusStr ? Math.min(Math.max(Number(radiusStr), 1), 150) : undefined;
  const limit = limitStr ? Math.min(Math.max(Number(limitStr), 1), 120) : 40;

  const data = searchClinics({
    q,
    state,
    category,
    bulkOnly,
    chineseOnly,
    weekendOnly,
    onlineBookingOnly,
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
    radiusKm: Number.isFinite(radiusKm) ? radiusKm : undefined,
    limit: Number.isFinite(limit) ? limit : 40,
  });

  return NextResponse.json(
    {
      ...data,
      attribution: "Official data compiled from Australian Government Department of Health & Healthdirect public datasets.",
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
