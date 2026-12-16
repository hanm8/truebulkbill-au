import { LocalGPView, areaMeta, gpArea } from "@/components/views/LocalGPView";
import { omitFromIndex } from "@/lib/search-index";
import { localFeePages } from "@/lib/fee-questions";
import type { Metadata } from "next";
import { hasLocality, ALL_SUBURBS, CATEGORY_META, getClinicsForSuburb } from "@/lib/clinics";
import { CATEGORY_ZH, buildZhAlternates } from "@/lib/i18n";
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
  if (area) return areaMeta(area, suburb, "zh");
  const catMeta = CATEGORY_META[category];
  if (!catMeta) return {};
  const { exact, nearby, suburb: sub } = getClinicsForSuburb(state, suburb, catMeta.key, 15);
  if (!sub) return {};
  if (!hasLocality(sub) || !(exact.length || nearby.length)) return { robots: omitFromIndex };
  const catZh =
    catMeta.key === "gp" ? "Bulk Billing 与 GP 收费" : CATEGORY_ZH[category]?.shortLabel || catMeta.shortLabel;
  return {
    title: `${sub.suburb} ${sub.state} ${sub.postcode} ${catZh}（${exact.length + nearby.length} 家诊所）`,
    description: `查找 ${sub.suburb} ${sub.state} ${sub.postcode} 本区及 15 公里内${catZh}，附地址、电话、地图与报销说明。预约 GP 前请确认自付费用。`,
    alternates: buildZhAlternates(`/${sub.stateSlug}/${sub.suburbSlug}/${category}`),
  };
}

export default async function ZhSuburbCategoryPage({
  params,
}: {
  params: Promise<{ state: string; suburb: string; category: string }>;
}) {
  const { state, suburb, category } = await params;
  const area = gpArea(state, suburb, category);
  if (area) return <LocalGPView slug={suburb} area={area} locale="zh" />;
  return <SuburbCategoryView stateSlug={state} suburbSlug={suburb} categorySlug={category} locale="zh" />;
}
