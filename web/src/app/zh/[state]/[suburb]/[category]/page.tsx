import type { Metadata } from "next";
import { ALL_SUBURBS, CATEGORY_META, getClinicsForSuburb } from "@/lib/clinics";
import { CATEGORY_ZH, buildZhAlternates } from "@/lib/i18n";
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
  const catZh = catMeta.key === "gp" ? "Bulk Billing 与 GP 收费" : CATEGORY_ZH[category]?.shortLabel || catMeta.shortLabel;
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
  return <SuburbCategoryView stateSlug={state} suburbSlug={suburb} categorySlug={category} locale="zh" />;
}
