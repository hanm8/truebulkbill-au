import type { Metadata } from "next";
import { CITY_SLUGS } from "@/lib/cities";
import { cityMetadata } from "@/lib/seo-meta";
import { CityView } from "@/components/views/CityView";

// Only the 8 capital-city slugs exist; anything else under /city/ is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return CITY_SLUGS.map((city) => ({ city }));
}

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  return cityMetadata(city, "zh");
}

export default async function CityPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  return <CityView citySlug={city} locale="zh" />;
}
