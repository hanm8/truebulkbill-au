import { NextRequest, NextResponse } from "next/server";
import { searchClinics } from "@/lib/clinics";

import { ageOptions, cardOptions, dayOptions, billingOptions, sourceOptions, visitorOptions } from "@/lib/gp-fees";

function option<T extends string>(value: string | null, allowed: readonly T[]) {
  return allowed.find((choice) => choice === value);
}

export async function GET(request: NextRequest) {
  return respond(new URL(request.url).searchParams);
}

export async function POST(request: NextRequest) {
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") ||
    Number(request.headers.get("content-length") || 0) > 4096
  ) {
    return new Response(null, { status: 400 });
  }
  const body = await request.text();
  if (body.length > 4096) return new Response(null, { status: 413 });
  return respond(new URLSearchParams(body), true);
}

function respond(searchParams: URLSearchParams, isPrivate = false) {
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
  const mode = searchParams.get("mode");
  const isMapMode = mode === "map";

  const lat = latStr ? Number(latStr) : undefined;
  const lng = lngStr ? Number(lngStr) : undefined;
  const radiusKm = radiusStr ? Math.min(Math.max(Number(radiusStr), 1), 150) : undefined;
  const limit = isMapMode ? 5000 : limitStr ? Math.min(Math.max(Number(limitStr), 1), 120) : 40;

  const visitor = option(searchParams.get("visitor"), visitorOptions);
  const billing = option(searchParams.get("billing"), billingOptions);
  const evidence = option(searchParams.get("evidence"), sourceOptions);
  const newPatientsOnly = searchParams.get("newPatientsOnly") === "true";
  const age = option(searchParams.get("age"), ageOptions);
  const card = option(searchParams.get("card"), cardOptions);
  const day = option(searchParams.get("day"), dayOptions);
  const gpFilter = age || day || card || visitor || billing || evidence || newPatientsOnly;
  if (
    // Never turn a partial or invalid location into an unranked national search.
    ((lat !== undefined || lng !== undefined) &&
      (lat == null ||
        lng == null ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        Math.abs(lat) > 90 ||
        Math.abs(lng) > 180 ||
        !latStr?.trim() ||
        !lngStr?.trim())) ||
    (searchParams.get("age") && !age) ||
    (searchParams.get("day") && !day) ||
    (searchParams.get("card") && !card) ||
    (visitor && (age || card)) ||
    (day && weekendOnly) ||
    (searchParams.get("visitor") && !visitor) ||
    (searchParams.get("billing") && !billing) ||
    (searchParams.get("evidence") && !evidence) ||
    (gpFilter && category && !["gp", "bulk-billing-gp"].includes(category))
  ) {
    return new Response(null, { status: 400 });
  }
  const data = searchClinics({
    q,
    state,
    category: category || (gpFilter ? "gp" : undefined),
    bulkOnly,
    billing,
    visitor,
    age,
    card,
    day,
    evidence,
    newPatientsOnly,
    localOnly: searchParams.get("localOnly") === "true",
    chineseOnly,
    weekendOnly,
    onlineBookingOnly,
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
    radiusKm: Number.isFinite(radiusKm) ? radiusKm : undefined,
    limit: Number.isFinite(limit) ? limit : 40,
  });

  const payload = isMapMode
    ? {
        total: data.total,
        resolvedLocation: data.resolvedLocation,
        results: data.results.map((c) => ({
          id: c.id,
          slug: c.slug,
          name: c.name,
          distanceKm: c.distanceKm,
          category: c.category,
          categoryLabel: c.categoryLabel,
          categorySlug: c.categorySlug,
          billingStatus: c.billingStatus,
          billingBadge: c.billingBadge,
          gpEvidence: c.gpEvidence && {
            state: c.gpEvidence.state,
            checkedAt: c.gpEvidence.checkedAt,
            conditions: c.gpEvidence.conditions,
            appointment: c.gpEvidence.appointment,
            policy: c.gpEvidence.policy,
            government: c.gpEvidence.government,
            confirmation: c.gpEvidence.confirmation,
          },
          address: c.address,
          suburb: c.suburb,
          state: c.state,
          postcode: c.postcode,
          phone: c.phone,
          lat: c.lat,
          lng: c.lng,
        })),
      }
    : data;

  return NextResponse.json(
    {
      ...payload,
      attribution:
        "Clinic data from the Australian Department of Health, Healthdirect and practice websites. Based on ABS ASGS GCCSA data and National HealthDirect Health Facilities © Commonwealth of Australia (Geoscience Australia) 2025, CC BY 4.0. Locality search adapted from G-NAF © Geoscape Australia. See https://data.gov.au/data/dataset/geocoded-national-address-file-g-naf for the licence and attribution.",
    },
    {
      headers: {
        "Cache-Control":
          isPrivate || q || latStr || lngStr || gpFilter
            ? "private, no-store"
            : "public, s-maxage=300, stale-while-revalidate=600",
      },
    },
  );
}
