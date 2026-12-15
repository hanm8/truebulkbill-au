import { NextRequest, NextResponse } from "next/server";
import { addCheckIn, getCheckInsForClinic, getRecentCheckIns } from "@/lib/checkins";
import { getClinicById } from "@/lib/clinics";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const clinicId = searchParams.get("clinicId");
  if (clinicId) {
    return NextResponse.json({ checkins: getCheckInsForClinic(clinicId) });
  }
  return NextResponse.json({ checkins: getRecentCheckIns(20) });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    // Honeypot spam field — silently accept without storing
    if (body.website_hp && String(body.website_hp).trim().length > 0) {
      return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
    }

    const clinicId = String(body.clinicId || "").trim();
    const clinic = getClinicById(clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Unknown clinic ID." }, { status: 400 });
    }

    const outcome = body.outcome === "gap_fee_charged" ? "gap_fee_charged" : "bulk_billed_0";
    const rawFee = Number(body.gapFeeAud ?? 0);
    const gapFeeAud =
      outcome === "bulk_billed_0"
        ? 0
        : Number.isFinite(rawFee) && rawFee >= 0 && rawFee <= 500
          ? Math.round(rawFee)
          : 0;

    const validPatientTypes = new Set(["standard_adult", "concession_pension", "child_under_16"]);
    const patientType = validPatientTypes.has(body.patientType)
      ? body.patientType
      : "standard_adult";

    const speaksMandarinOrCantonese = Boolean(body.speaksMandarinOrCantonese);
    const note = String(body.note || "")
      .replace(/[<>]/g, "")
      .trim()
      .slice(0, 240);

    const created = addCheckIn({
      clinicId: clinic.id,
      clinicSlug: clinic.slug,
      outcome,
      gapFeeAud,
      patientType,
      speaksMandarinOrCantonese,
      note,
    });

    return NextResponse.json({ ok: true, checkin: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
