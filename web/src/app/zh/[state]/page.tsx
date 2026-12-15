import type { Metadata } from "next";
import { DATASET_STATS, STATE_META } from "@/lib/clinics";
import { buildZhAlternates, localizeStateCapital, localizeStateName } from "@/lib/i18n";
import { StateView } from "@/components/views/StateView";

export function generateStaticParams() {
  return Object.keys(STATE_META).map((state) => ({ state }));
}

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const { state } = await params;
  const meta = STATE_META[state.toLowerCase()];
  if (!meta) return {};
  const count = DATASET_STATS.byState[meta.code] || 0;
  const stZh = localizeStateName(meta.code, meta.name, "zh");
  const capZh = localizeStateCapital(meta.code, meta.capital, "zh");
  return {
    title: `${stZh} / ${capZh} Bulk Billing 免费 GP 与诊所名单（${count.toLocaleString()} 家）`,
    description: `查看 ${stZh}（${capZh}及全州各区）共 ${count.toLocaleString()} 家澳洲联邦卫生部官方 100% Bulk Billing GP、免费急诊 UCC 与 Medicare MRI 扫描点。`,
    alternates: buildZhAlternates(`/${meta.slug}`),
  };
}

export default async function ZhStatePage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  return <StateView stateSlug={state} locale="zh" />;
}
