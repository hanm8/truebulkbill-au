import type { Metadata } from "next";
import { ALL_SUBURBS, CATEGORY_META, getClinicsForSuburb } from "@/lib/clinics";
import { buildAlternates } from "@/lib/i18n";
import { SuburbCategoryView } from "@/components/views/SuburbCategoryView";

export const dynamicParams = true;

export function generateStaticParams() {
  const params: { state: string; suburb: string; category: string }[] = [];
  for (const s of ALL_SUBURBS.slice(0, 40)) {
    params.push({ state: s.stateSlug, suburb: s.suburbSlug, category: "bulk-billing-gp" });
    params.push({ state: s.stateSlug, suburb: s.suburbSlug, category: "bulk-billing-mri" });
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ state: string; suburb: string; category: string }>;
}): Promise<Metadata> {
  const { state, suburb, category } = await params;
  const catMeta = CATEGORY_META[category];
  if (!catMeta) return {};
  const { exact, nearby, suburb: sub } = getClinicsForSuburb(state, suburb, catMeta.key, 15);
  if (!sub) return {};
  const label = catMeta.key === "gp" ? "Bulk billing and GP fees" : catMeta.label;
  return {
    title: `${label} in ${sub.suburb} ${sub.state} ${sub.postcode} (${exact.length + nearby.length} Clinics)`,
    description: `Find ${exact.length} ${catMeta.key === "gp" ? "GP clinics" : label} in ${sub.suburb} ${sub.state} ${sub.postcode} plus ${nearby.length} clinics within 15 km. Confirm GP fees before booking.`,
    alternates: buildAlternates(`/${sub.stateSlug}/${sub.suburbSlug}/${category}`),
  };
}

export default async function SuburbCategoryPage({
  params,
}: {
  params: Promise<{ state: string; suburb: string; category: string }>;
}) {
  const { state, suburb, category } = await params;
  return <SuburbCategoryView stateSlug={state} suburbSlug={suburb} categorySlug={category} locale="en" />;
}
