import type { Metadata } from "next";
import { getClinicBySlug } from "@/lib/clinics";
import { buildZhAlternates, localizeClinicBadge } from "@/lib/i18n";
import { ClinicDetailView } from "@/components/views/ClinicDetailView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const clinic = getClinicBySlug(slug);
  if (!clinic) return {};
  return {
    title: `${clinic.name} — ${localizeClinicBadge(clinic, "zh")}（${clinic.suburb} ${clinic.state} ${clinic.postcode}）`,
    description: `${clinic.name} 地址：${clinic.address}。查看澳洲联邦卫生部官方 Bulk Billing 核验状态、电话、地图导航及社区患者真实 Gap Fee 打卡。`,
    alternates: buildZhAlternates(`/clinic/${clinic.slug}`),
  };
}

export default async function ZhClinicDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ClinicDetailView slug={slug} locale="zh" />;
}
