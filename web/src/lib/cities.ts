import { STATE_META } from "./states";

/**
 * Metadata-only module (safe to import from client components such as SiteFooter).
 * Do NOT import "@/lib/clinics" here — that would pull the full clinic dataset into client bundles.
 * Metro computations live in "@/lib/seo-data" (server only).
 */

export const CITY_RADIUS_KM = 25;

export interface CityMeta {
  slug: string;
  name: string;
  nameZh: string;
  stateSlug: string;
  stateCode: string;
  stateName: string;
  lat: number;
  lng: number;
}

const CITY_ZH: Record<string, string> = {
  melbourne: "墨尔本",
  sydney: "悉尼",
  brisbane: "布里斯班",
  perth: "珀斯",
  adelaide: "阿德莱德",
  canberra: "堪培拉",
  hobart: "霍巴特",
  darwin: "达尔文",
};

export const CITY_SLUGS = [
  "melbourne",
  "sydney",
  "brisbane",
  "perth",
  "adelaide",
  "canberra",
  "hobart",
  "darwin",
] as const;

/** Capital-city CBD coordinates come from STATE_META so there is a single source of truth. */
export const CITY_META: Record<string, CityMeta> = Object.fromEntries(
  CITY_SLUGS.map((slug) => {
    const st = Object.values(STATE_META).find((s) => s.capital.toLowerCase() === slug);
    if (!st) throw new Error("No state capital found for city slug: " + slug);
    const meta: CityMeta = {
      slug,
      name: st.capital,
      nameZh: CITY_ZH[slug],
      stateSlug: st.slug,
      stateCode: st.code,
      stateName: st.name,
      lat: st.lat,
      lng: st.lng,
    };
    return [slug, meta];
  })
);

export function getCityMeta(slug: string): CityMeta | undefined {
  return CITY_META[slug.toLowerCase()];
}

export interface HubPage {
  key: "guide" | "ucc" | "mri" | "weekend" | "chinese";
  path: string;
  en: string;
  zh: string;
}

/** The five national SEO hubs. Used by the sitemap, HomeView, SiteFooter and cross-links. */
export const HUB_PAGES: HubPage[] = [
  {
    key: "guide",
    path: "/guides/what-is-bulk-billing-australia",
    en: "What is bulk billing? Plain-English guide",
    zh: "澳洲 Bulk Billing 是什么？中文指南",
  },
  {
    key: "ucc",
    path: "/medicare-urgent-care-clinics",
    en: "Medicare Urgent Care Clinics",
    zh: "Medicare 紧急护理诊所 (UCC)",
  },
  {
    key: "mri",
    path: "/bulk-billing-mri",
    en: "Bulk billing MRI: Medicare-eligible sites",
    zh: "Medicare MRI 核磁共振网点",
  },
  {
    key: "weekend",
    path: "/weekend-bulk-billing-gp",
    en: "Weekend bulk billing GPs",
    zh: "周末营业的 Bulk Billing GP",
  },
  {
    key: "chinese",
    path: "/mandarin-cantonese-bulk-billing-gp",
    en: "Mandarin & Cantonese speaking GPs",
    zh: "国语 / 粤语 Bulk Billing GP",
  },
];

export function cityPath(slug: string): string {
  return "/city/" + slug;
}
