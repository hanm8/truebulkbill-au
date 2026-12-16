import type { Metadata } from "next";
import { clinicMetadata } from "@/lib/directory-metadata";
import { ClinicDetailView } from "@/components/views/ClinicDetailView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return clinicMetadata(slug, "zh");
}

export default async function ZhClinicDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ClinicDetailView slug={slug} locale="zh" />;
}
