import type { Metadata } from "next";
import { ALL_SUBURBS, getClinicsForSuburb } from "@/lib/clinics";
import { buildZhAlternates } from "@/lib/i18n";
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
    title: `${sub.suburb} ${sub.state} ${sub.postcode} GP 与诊所收费信息（本区 ${exact.length} 家 + 周边 ${nearby.length} 家）`,
    description: `查看 ${sub.suburb} ${sub.state} ${sub.postcode} ${sub.gpCount} 家 GP 诊所、${sub.uccCount} 家紧急护理与 ${sub.mriCount} 家 Medicare MRI，含地图、电话与费用说明。预约 GP 前请确认自付费用。`,
    alternates: buildZhAlternates(`/${sub.stateSlug}/${sub.suburbSlug}`),
  };
}

export default async function ZhSuburbPage({
  params,
}: {
  params: Promise<{ state: string; suburb: string }>;
}) {
  const { state, suburb } = await params;
  return <SuburbView stateSlug={state} suburbSlug={suburb} locale="zh" />;
}
