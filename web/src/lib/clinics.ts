import clinicsRaw from "@/data/clinics.json";
import suburbsRaw from "@/data/suburbs.json";
import statsRaw from "@/data/stats.json";
import postcodesRaw from "@/data/postcodes_index.json";

export type CategoryKey =
  | "gp"
  | "urgent-care"
  | "mri-imaging"
  | "pet-imaging"
  | "womens-health"
  | "mental-health";

export interface Clinic {
  id: string;
  slug: string;
  name: string;
  practice?: string | null;
  category: CategoryKey;
  categoryLabel: string;
  categorySlug: string;
  billingStatus: "100_percent_bulk_billing" | "medicare_eligible_confirm_bulk_bill" | "medicare_funded_clinic";
  billingBadge: string;
  billingNote: string;
  address: string;
  suburb: string;
  suburbSlug: string;
  state: string;
  postcode: string;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  lspn?: string | null;
  sourceName: string;
  sourceUrl: string;
  verifiedAt: string;
  medicareProgram: string;
  websiteVerifiedAt?: string;
  bookingProvider?: string | null;
  bookingUrl?: string | null;
  languages?: string[];
  speaksChinese?: boolean;
  openWeekends?: boolean;
  openSaturday?: boolean;
  openSunday?: boolean;
  open7Days?: boolean;
  acceptingNewPatients?: boolean | null;
}

export interface SuburbSummary {
  state: string;
  stateName: string;
  stateSlug: string;
  suburb: string;
  suburbSlug: string;
  postcode: string;
  lat: number;
  lng: number;
  totalClinics: number;
  gpCount: number;
  uccCount: number;
  mriCount: number;
  petCount: number;
  womensHealthCount: number;
  mentalHealthCount: number;
}

export interface PostcodeEntry {
  postcode: string;
  state: string;
  suburbs: string[];
  lat: number;
  lng: number;
}

export interface DatasetStats {
  generatedAt: string;
  dataDate: string;
  totalClinics: number;
  totalSuburbs: number;
  total100PercentBulkBilling: number;
  byState: Record<string, number>;
  byCategory: Record<string, number>;
  topSuburbs: SuburbSummary[];
  topVicSuburbs: SuburbSummary[];
  topNswSuburbs: SuburbSummary[];
  topQldSuburbs: SuburbSummary[];
  sources: { name: string; url: string; count: number }[];
  enrichment?: {
    websitesChecked: number;
    websitesLiveOk: number;
    withDirectBookingUrl: number;
    withChineseLanguage: number;
    withWeekendHours: number;
    bookingProviders: Record<string, number>;
    topLanguages: Record<string, number>;
  };
}

export { STATE_META } from "./states";

export const CATEGORY_META: Record<string, { key: CategoryKey; slug: string; label: string; shortLabel: string; description: string }> = {
  "bulk-billing-gp": {
    key: "gp",
    slug: "bulk-billing-gp",
    label: "Bulk Billing GPs",
    shortLabel: "100% Bulk Billing GP",
    description: "General practices registered on the Australian Government's official Bulk Billing GP Finder (100% bulk billed eligible Medicare GP consults).",
  },
  "urgent-care": {
    key: "urgent-care",
    slug: "urgent-care",
    label: "Medicare Urgent Care Clinics",
    shortLabel: "Urgent Care (UCC)",
    description: "Federal Medicare Urgent Care Clinics — walk-in urgent non-life-threatening care, 100% bulk billed with Medicare card.",
  },
  "bulk-billing-mri": {
    key: "mri-imaging",
    slug: "bulk-billing-mri",
    label: "Medicare MRI Imaging",
    shortLabel: "MRI Imaging",
    description: "Licensed Medicare-eligible MRI units across Australia (LSPN accredited). Confirm $0 gap bulk billing for your referral item when booking.",
  },
  "pet-scan": {
    key: "pet-imaging",
    slug: "pet-scan",
    label: "Medicare PET Scans",
    shortLabel: "PET Scan",
    description: "Accredited Medicare-eligible PET imaging units nationwide.",
  },
  "womens-health": {
    key: "womens-health",
    slug: "womens-health",
    label: "Endometriosis & Pelvic Pain Clinics",
    shortLabel: "Women's Health",
    description: "Federal Medicare-funded Endometriosis & Pelvic Pain Clinics.",
  },
  "mental-health": {
    key: "mental-health",
    slug: "mental-health",
    label: "Medicare Mental Health Centres",
    shortLabel: "Mental Health",
    description: "Australian Government funded Perinatal & Medicare Mental Health Centres.",
  },
};

export const CHINESE_HUB_SUBURBS = [
  { state: "vic", slug: "box-hill", label: "Box Hill 博士山 (VIC 3128)" },
  { state: "vic", slug: "glen-waverley", label: "Glen Waverley (VIC 3150)" },
  { state: "vic", slug: "clayton", label: "Clayton (VIC 3168)" },
  { state: "vic", slug: "melbourne", label: "Melbourne CBD (VIC 3000)" },
  { state: "vic", slug: "springvale", label: "Springvale (VIC 3171)" },
  { state: "vic", slug: "preston", label: "Preston (VIC 3072)" },
  { state: "nsw", slug: "hurstville", label: "Hurstville 好市围 (NSW 2220)" },
  { state: "nsw", slug: "burwood", label: "Burwood (NSW 2134)" },
  { state: "nsw", slug: "parramatta", label: "Parramatta (NSW 2150)" },
  { state: "qld", slug: "sunnybank", label: "Sunnybank (QLD 4109)" },
];

export const ALL_CLINICS: Clinic[] = clinicsRaw as Clinic[];
export const ALL_SUBURBS: SuburbSummary[] = suburbsRaw as SuburbSummary[];
export const DATASET_STATS: DatasetStats = statsRaw as DatasetStats;
export const POSTCODES_INDEX: Record<string, PostcodeEntry> = postcodesRaw as Record<string, PostcodeEntry>;

const CLINIC_BY_SLUG = new Map<string, Clinic>(ALL_CLINICS.map((c) => [c.slug, c]));
const CLINIC_BY_ID = new Map<string, Clinic>(ALL_CLINICS.map((c) => [c.id, c]));
const SUBURB_BY_KEY = new Map<string, SuburbSummary>(ALL_SUBURBS.map((s) => [`${s.stateSlug}/${s.suburbSlug}`, s]));

export function getClinicBySlug(slug: string): Clinic | undefined {
  return CLINIC_BY_SLUG.get(slug);
}

export function getClinicById(id: string): Clinic | undefined {
  return CLINIC_BY_ID.get(id);
}

export function getSuburb(stateSlug: string, suburbSlug: string): SuburbSummary | undefined {
  return SUBURB_BY_KEY.get(`${stateSlug.toLowerCase()}/${suburbSlug.toLowerCase()}`);
}

export function getSuburbsByState(stateSlug: string): SuburbSummary[] {
  const s = stateSlug.toLowerCase();
  return ALL_SUBURBS.filter((sub) => sub.stateSlug === s);
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface ClinicWithDistance extends Clinic {
  distanceKm?: number;
}

export function getClinicsForSuburb(
  stateSlug: string,
  suburbSlug: string,
  categoryKey?: CategoryKey,
  nearbyRadiusKm = 10
): { exact: ClinicWithDistance[]; nearby: ClinicWithDistance[]; suburb: SuburbSummary | undefined } {
  const sub = getSuburb(stateSlug, suburbSlug);
  const stateCode = stateSlug.toUpperCase();
  const exact = ALL_CLINICS.filter(
    (c) =>
      c.state === stateCode &&
      c.suburbSlug === suburbSlug.toLowerCase() &&
      (!categoryKey || c.category === categoryKey)
  ).sort((a, b) => Number(b.category === "gp") - Number(a.category === "gp"));

  if (!sub) {
    return { exact, nearby: [], suburb: undefined };
  }

  const exactIds = new Set(exact.map((c) => c.id));
  const nearby: ClinicWithDistance[] = [];
  for (const c of ALL_CLINICS) {
    if (exactIds.has(c.id)) continue;
    if (categoryKey && c.category !== categoryKey) continue;
    const dist = haversineKm(sub.lat, sub.lng, c.lat, c.lng);
    if (dist <= nearbyRadiusKm) {
      nearby.push({ ...c, distanceKm: Math.round(dist * 10) / 10 });
    }
  }
  nearby.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

  return { exact, nearby: nearby.slice(0, 18), suburb: sub };
}

type Place = Pick<SuburbSummary, "suburb" | "state" | "postcode" | "lat" | "lng"> & {
  approximate?: boolean;
};

const normalise = (value: string) => value.toLowerCase().replace(/[,\s]+/g, " ").trim();
const places = new Map<string, Place[]>();
function indexPlace(place: Place) {
  const { suburb, state, postcode } = place;
  for (const alias of [suburb, `${suburb} ${state}`, `${suburb} ${postcode}`, `${suburb} ${state} ${postcode}`]) {
    const key = normalise(alias);
    const matches = places.get(key) || [];
    // The index also contains mail-only postcodes (over 100 for Sydney).
    // Do not offer those as alternative suburbs when a local listing exists.
    if (place.approximate && !alias.endsWith(postcode) &&
        matches.some(m => m.state === state && !m.approximate)) continue;
    if (!matches.some(m => m.state === state && m.postcode === postcode)) matches.push(place);
    places.set(key, matches);
  }
}
// Prefer a local centre. A postcode estimate also covers suburbs with no local listing.
ALL_SUBURBS.forEach(indexPlace);
for (const pc of Object.values(POSTCODES_INDEX)) {
  for (const suburb of pc.suburbs) {
    indexPlace({ suburb, state: pc.state, postcode: pc.postcode, lat: pc.lat, lng: pc.lng, approximate: true });
  }
}

export function searchClinics(params: {
  q?: string;
  state?: string;
  category?: string;
  bulkOnly?: boolean;
  chineseOnly?: boolean;
  weekendOnly?: boolean;
  onlineBookingOnly?: boolean;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  limit?: number;
}): {
  results: ClinicWithDistance[];
  total: number;
  resolvedLocation?: string;
  alternatives?: [string, string, string][];
  approximate?: boolean;
} {
  const q = (params.q || "").trim().toLowerCase();
  const stateCode = params.state && params.state !== "ALL" ? params.state.toUpperCase() : null;
  const cat = params.category && params.category !== "all" ? params.category : null;
  const bulkOnly = Boolean(params.bulkOnly);
  const chineseOnly = Boolean(params.chineseOnly);
  const weekendOnly = Boolean(params.weekendOnly);
  const onlineBookingOnly = Boolean(params.onlineBookingOnly);
  const limit = Math.min(params.limit || 40, 5000);

  let targetLat = params.lat;
  let targetLng = params.lng;
  let resolvedLocation: string | undefined;

  let approximate = false;
  if (q && targetLat === undefined) {
    const pc = /^\d{4}$/.test(q) ? POSTCODES_INDEX[q] : undefined;
    if (pc) {
      targetLat = pc.lat;
      targetLng = pc.lng;
      resolvedLocation = `${pc.suburbs.slice(0, 2).join(", ")} ${pc.state} ${pc.postcode}`;
      approximate = true;
    } else {
      const matches = (places.get(normalise(q)) || []).filter(s => !stateCode || s.state === stateCode);
      if (matches.length > 1) {
        return { total: 0, results: [], alternatives: matches.map(s => [s.suburb, s.state, s.postcode]) };
      }
      if (matches.length === 1) {
        const match = matches[0];
        targetLat = match.lat;
        targetLng = match.lng;
        resolvedLocation = `${match.suburb} ${match.state} ${match.postcode}`;
        approximate = !!match.approximate;
      }
    }
  }

  let filtered: ClinicWithDistance[] = [];

  for (const c of ALL_CLINICS) {
    if (stateCode && c.state !== stateCode) continue;
    if (cat && c.category !== cat && c.categorySlug !== cat) continue;
    if (bulkOnly && c.billingStatus !== "100_percent_bulk_billing") continue;
    if (chineseOnly && !c.speaksChinese) continue;
    if (weekendOnly && !c.openWeekends) continue;
    if (onlineBookingOnly && !c.bookingUrl) continue;

    if (targetLat !== undefined && targetLng !== undefined) {
      const dist = haversineKm(targetLat, targetLng, c.lat, c.lng);
      const maxR = params.radiusKm ?? 25;
      if (dist <= maxR) {
        filtered.push({ ...c, distanceKm: Math.round(dist * 10) / 10 });
      }
      continue;
    }

    if (q) {
      const hay = `${c.name} ${c.suburb} ${c.postcode} ${c.address} ${c.state} ${c.categoryLabel}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    filtered.push(c);
  }

  if (targetLat !== undefined && targetLng !== undefined) {
    filtered.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  } else if (q) {
    filtered.sort((a, b) => {
      const aExact = a.suburb.toLowerCase() === q || a.postcode === q ? 0 : 1;
      const bExact = b.suburb.toLowerCase() === q || b.postcode === q ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      return a.name.localeCompare(b.name);
    });
  }

  return {
    total: filtered.length,
    results: filtered.slice(0, limit),
    resolvedLocation,
    approximate,
  };
}
