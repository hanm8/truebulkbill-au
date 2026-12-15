import type { Metadata } from "next";
import { ALL_SUBURBS, getClinicsForSuburb } from "@/lib/clinics";
import { buildAlternates } from "@/lib/i18n";
import { SuburbView } from "@/components/views/SuburbView";

export const dynamicParams = true;

export function generateStaticParams() {
  return ALL_SUBURBS.slice(0, 120).map((s) => ({
    state: s.stateSlug,
    suburb: s.suburbSlug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ state: string; suburb: string }>;
}): Promise<Metadata> {
  const { state, suburb } = await params;
  const { exact, nearby, suburb: sub } = getClinicsForSuburb(state, suburb);
  if (!sub) return {};
  return {
    title: `Bulk Billing GP & Clinics in ${sub.suburb} ${sub.state} ${sub.postcode} (${exact.length} Local + ${nearby.length} Nearby)`,
    description: `Compare ${sub.gpCount} official 100% Bulk Billing GPs, ${sub.uccCount} Medicare Urgent Care Clinics, and ${sub.mriCount} Medicare MRI units in ${sub.suburb} ${sub.state} ${sub.postcode} plus ${nearby.length} verified clinics within 10km.`,
    alternates: buildAlternates(`/${sub.stateSlug}/${sub.suburbSlug}`),
  };
}

export default async function SuburbPage({
  params,
}: {
  params: Promise<{ state: string; suburb: string }>;
}) {
  const { state, suburb } = await params;
  return <SuburbView stateSlug={state} suburbSlug={suburb} locale="en" />;
}
