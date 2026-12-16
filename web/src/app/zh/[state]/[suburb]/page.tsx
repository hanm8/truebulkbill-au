import type { Metadata } from "next";
import { suburbMetadata } from "@/lib/directory-metadata";
import { ALL_SUBURBS } from "@/lib/clinics";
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
  return suburbMetadata(state, suburb, "zh");
}

export default async function ZhSuburbPage({
  params,
}: {
  params: Promise<{ state: string; suburb: string }>;
}) {
  const { state, suburb } = await params;
  return <SuburbView stateSlug={state} suburbSlug={suburb} locale="zh" />;
}
