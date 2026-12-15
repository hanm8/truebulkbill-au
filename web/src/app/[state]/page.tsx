import type { Metadata } from "next";
import { DATASET_STATS, STATE_META } from "@/lib/clinics";
import { buildAlternates } from "@/lib/i18n";
import { StateView } from "@/components/views/StateView";

export function generateStaticParams() {
  return Object.keys(STATE_META).map((state) => ({ state }));
}

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const { state } = await params;
  const meta = STATE_META[state.toLowerCase()];
  if (!meta) return {};
  const count = DATASET_STATS.byState[meta.code] || 0;
  return {
    title: `Bulk Billing, GP Fees and Clinics in ${meta.name} (${count.toLocaleString()} Listed Clinics)`,
    description: `Explore ${count.toLocaleString()} listed clinics, including GPs, Medicare Urgent Care Clinics, and MRI/PET imaging centres across ${meta.name} (${meta.capital} & regional suburbs). Confirm GP fees before booking.`,
    alternates: buildAlternates(`/${meta.slug}`),
  };
}

export default async function StatePage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  return <StateView stateSlug={state} locale="en" />;
}
