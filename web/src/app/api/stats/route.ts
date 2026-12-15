import { NextResponse } from "next/server";
import { DATASET_STATS } from "@/lib/clinics";

export async function GET() {
  return NextResponse.json(DATASET_STATS, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
