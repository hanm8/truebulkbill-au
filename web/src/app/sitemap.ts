import { localFeePages, localGPPath, questionSlugs } from "@/lib/fee-questions";
import type { MetadataRoute } from "next";
import { ALL_SUBURBS, STATE_META } from "@/lib/clinics";
import { SITE_URL } from "@/lib/i18n";
import { CITY_SLUGS, HUB_PAGES, cityPath } from "@/lib/cities";

function bilingualEntry(
  enPath: string,
  priority: number,
  changeFrequency: "daily" | "weekly"
): MetadataRoute.Sitemap {
  const now = new Date();
  const clean = enPath.startsWith("/") ? enPath : `/${enPath}`;
  const zhPath = clean === "/" ? "/zh" : `/zh${clean}`;
  const alternates = {
    languages: {
      "en-AU": `${SITE_URL}${clean}`,
      "zh-Hans-AU": `${SITE_URL}${zhPath}`,
    },
  };
  return [
    { url: `${SITE_URL}${clean}`, lastModified: now, changeFrequency, priority, alternates },
    { url: `${SITE_URL}${zhPath}`, lastModified: now, changeFrequency, priority, alternates },
  ];
}

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [
    ...bilingualEntry("/", 1.0, "daily"),
    ...bilingualEntry("/tools/gap-fee-calculator", 0.9, "weekly"),
    ...bilingualEntry("/terms", 0.3, "weekly"),
    ...bilingualEntry("/privacy", 0.3, "weekly"),
  ];

  for (const question of questionSlugs) {
    entries.push(...bilingualEntry("/guides/" + question, 0.85, "weekly"));
  }
  for (const suburb of Object.keys(localFeePages)) {
    entries.push(...bilingualEntry(localGPPath(suburb), 0.85, "weekly"));
  }

  for (const slug of CITY_SLUGS) {
    entries.push(...bilingualEntry(cityPath(slug), 0.9, "weekly"));
  }
  for (const hub of HUB_PAGES) {
    entries.push(...bilingualEntry(hub.path, 0.9, "weekly"));
  }

  for (const st of Object.keys(STATE_META)) {
    entries.push(...bilingualEntry(`/${st}`, 0.9, "daily"));
  }

  for (const sub of ALL_SUBURBS) {
    entries.push(
      ...bilingualEntry(`/${sub.stateSlug}/${sub.suburbSlug}`, sub.totalClinics >= 5 ? 0.85 : 0.7, "weekly")
    );
  }

  return entries;
}
