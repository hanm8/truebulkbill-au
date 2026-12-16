import { LocalGPView, areaMeta, gpArea } from "@/components/views/LocalGPView";
import { omitFromIndex } from "@/lib/search-index";
import { localFeePages } from "@/lib/fee-questions";
import type { Metadata } from "next";
import { hasLocality, ALL_SUBURBS, CATEGORY_META, getClinicsForSuburb } from "@/lib/clinics";
import { buildAlternates } from "@/lib/i18n";
import { SuburbCategoryView } from "@/components/views/SuburbCategoryView";

export const dynamicParams = true;
// Refresh the directory evidence on ordinary statically generated area pages.
export const revalidate = 3600;

export function generateStaticParams() {
  const params: { state: string; suburb: string; category: string }[] = [];
  for (const s of ALL_SUBURBS.slice(0, 40)) {
    params.push({ state: s.stateSlug, suburb: s.suburbSlug, category: "bulk-billing-gp" });
    params.push({ state: s.stateSlug, suburb: s.suburbSlug, category: "bulk-billing-mri" });
  }
  // Discover the live GP pages at build time. Otherwise an on-demand
  // static fallback cannot switch to request-time fee verification.
  for (const suburb of Object.keys(localFeePages)) {
    if (!params.some((p) => p.state === "vic" && p.suburb === suburb && p.category === "bulk-billing-gp")) {
      params.push({ state: "vic", suburb, category: "bulk-billing-gp" });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ state: string; suburb: string; category: string }>;
}): Promise<Metadata> {
  const { state, suburb, category } = await params;
  const area = gpArea(state, suburb, category);
  if (area) return areaMeta(area, suburb, "en");
  const catMeta = CATEGORY_META[category];
  if (!catMeta) return {};
  const { exact, nearby, suburb: sub } = getClinicsForSuburb(state, suburb, catMeta.key, 15);
  if (!sub) return {};
  if (!hasLocality(sub) || !(exact.length || nearby.length)) return { robots: omitFromIndex };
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
  const area = gpArea(state, suburb, category);
  if (area) return <LocalGPView slug={suburb} area={area} locale="en" />;
  return <SuburbCategoryView stateSlug={state} suburbSlug={suburb} categorySlug={category} locale="en" />;
}
