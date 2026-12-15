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
    description: `${clinic.name} 地址：${clinic.address}。查看收费说明、适用条件、信息来源、电话及地图导航。`,
    alternates: buildZhAlternates(`/clinic/${clinic.slug}`),
  };
}

export default async function ZhClinicDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ClinicDetailView slug={slug} locale="zh" />;
}
