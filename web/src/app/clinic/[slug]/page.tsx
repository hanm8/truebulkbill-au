import type { Metadata } from "next";
import { getClinicBySlug } from "@/lib/clinics";
import { buildAlternates } from "@/lib/i18n";
import { ClinicDetailView } from "@/components/views/ClinicDetailView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const clinic = getClinicBySlug(slug);
  if (!clinic) return {};
  return {
    title: `${clinic.name} — ${clinic.billingBadge} in ${clinic.suburb} ${clinic.state} ${clinic.postcode}`,
    description: `${clinic.name} (${clinic.address}). ${clinic.billingNote} View official Dept of Health verification, phone number, map, and community gap-fee check-ins.`,
    alternates: buildAlternates(`/clinic/${clinic.slug}`),
  };
}

export default async function ClinicDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ClinicDetailView slug={slug} locale="en" />;
}
