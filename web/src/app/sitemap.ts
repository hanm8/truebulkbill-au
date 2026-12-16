import type { MetadataRoute } from "next";
import { ALL_CLINICS, ALL_SUBURBS, STATE_META } from "@/lib/clinics";
import { buildAlternates } from "@/lib/i18n";
import { CITY_SLUGS, HUB_PAGES, cityPath } from "@/lib/cities";
import { localFeePages, localGPPath, questionSlugs } from "@/lib/fee-questions";
import { promoteClinic } from "@/lib/search-index";

// Re-evaluate time-limited website evidence and practice confirmations.
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = new Set([
    "/",
    "/tools/gap-fee-calculator",
    "/terms",
    "/privacy",
    ...questionSlugs.map((slug) => "/guides/" + slug),
    ...Object.keys(localFeePages).map(localGPPath),
    ...CITY_SLUGS.map(cityPath),
    ...HUB_PAGES.map((hub) => hub.path),
    ...Object.keys(STATE_META).map((state) => "/" + state),
  ]);
  for (const sub of ALL_SUBURBS) {
    if (sub.totalClinics > 0) paths.add("/" + sub.stateSlug + "/" + sub.suburbSlug);
  }
  const now = Date.now();
  for (const clinic of ALL_CLINICS) {
    if (promoteClinic(clinic, now)) paths.add("/clinic/" + clinic.slug);
  }

  // Use exactly the language cluster in the HTML head. There is no reliable
  // page-level modification history, so omit lastmod instead of using build time.
  const entries: MetadataRoute.Sitemap = [];
  for (const path of paths) {
    const { languages } = buildAlternates(path);
    for (const url of [languages["en-AU"], languages["zh-Hans-AU"]]) {
      entries.push({ url, alternates: { languages } });
    }
  }
  return entries;
}
