import feeSnapshot from "@/data/gp-fees.json";
import confirmations from "@/data/practice-confirmations.json";
import {
  applyGPFees,
  currentGP,
  billingGroup,
  sourceMatches,
  visitMatches,
  type GPEvidence,
  type BillingOption,
  type BillingCounts,
  type VisitOption,
  type EvidenceOption,
} from "./gp-fees";
import clinicsRaw from "@/data/clinics.json";
import suburbsRaw from "@/data/suburbs.json";
import statsRaw from "@/data/stats.json";
import postcodesRaw from "@/data/postcodes_index.json";

export type CategoryKey = "gp" | "urgent-care" | "mri-imaging" | "pet-imaging" | "womens-health" | "mental-health";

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
  gpEvidence?: GPEvidence;
  practiceKey?: string;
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

// G-NAF locality points. A false fifth entry marks a secondary postcode.
type Area = [name: string, state: string, lat: number, lng: number, primary?: boolean];
export type PlaceLabel = [name: string, state: string, postcode: string];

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

export const CATEGORY_META: Record<
  string,
  { key: CategoryKey; slug: string; label: string; shortLabel: string; description: string }
> = {
  "bulk-billing-gp": {
    key: "gp",
    slug: "bulk-billing-gp",
    label: "GP clinics",
    shortLabel: "GP clinics",
    description:
      "GP practices from the government finder and clinic websites. Check eligibility, time and fees with your doctor.",
  },
  "urgent-care": {
    key: "urgent-care",
    slug: "urgent-care",
    label: "Medicare Urgent Care Clinics",
    shortLabel: "Urgent Care (UCC)",
    description:
      "Federal Medicare Urgent Care Clinics — walk-in urgent non-life-threatening care, 100% bulk billed with Medicare card.",
  },
  "bulk-billing-mri": {
    key: "mri-imaging",
    slug: "bulk-billing-mri",
    label: "Medicare MRI Imaging",
    shortLabel: "MRI Imaging",
    description:
      "Licensed Medicare-eligible MRI units across Australia (LSPN accredited). Confirm $0 gap bulk billing for your referral item when booking.",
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

const directory = applyGPFees(
  clinicsRaw as Clinic[],
  suburbsRaw as SuburbSummary[],
  statsRaw as DatasetStats,
  feeSnapshot as Parameters<typeof applyGPFees>[3],
  confirmations,
);
export const ALL_CLINICS: Clinic[] = directory.clinics;
export const ALL_SUBURBS: SuburbSummary[] = directory.suburbs;
export const DATASET_STATS: DatasetStats = directory.stats;
const POSTCODES_INDEX = postcodesRaw as unknown as Record<string, Area[]>;

const CLINIC_BY_SLUG = new Map<string, Clinic>(ALL_CLINICS.map((c) => [c.slug, c]));
const CLINIC_BY_ID = new Map<string, Clinic>(ALL_CLINICS.map((c) => [c.id, c]));
const SUBURB_BY_KEY = new Map<string, SuburbSummary>(ALL_SUBURBS.map((s) => [`${s.stateSlug}/${s.suburbSlug}`, s]));

export function getClinicBySlug(slug: string): Clinic | undefined {
  const clinic = CLINIC_BY_SLUG.get(slug);
  return clinic && currentGP(clinic);
}

export function getClinicById(id: string): Clinic | undefined {
  const clinic = CLINIC_BY_ID.get(id);
  return clinic && currentGP(clinic);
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
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface ClinicWithDistance extends Clinic {
  distanceKm?: number;
}

export function getClinicsForSuburb(
  stateSlug: string,
  suburbSlug: string,
  categoryKey?: CategoryKey,
  nearbyRadiusKm = 10,
): { exact: ClinicWithDistance[]; nearby: ClinicWithDistance[]; suburb: SuburbSummary | undefined } {
  const sub = getSuburb(stateSlug, suburbSlug);
  const stateCode = stateSlug.toUpperCase();
  const exact = ALL_CLINICS.filter(
    (c) =>
      c.state === stateCode &&
      c.suburbSlug === suburbSlug.toLowerCase() &&
      (!categoryKey || c.category === categoryKey),
  )
    .map((c) => currentGP(c))
    .sort((a, b) => Number(b.category === "gp") - Number(a.category === "gp"));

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
      nearby.push({ ...currentGP(c), distanceKm: Math.round(dist * 10) / 10 });
    }
  }
  nearby.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

  return { exact, nearby: nearby.slice(0, 18), suburb: sub };
}

type Place = Pick<SuburbSummary, "suburb" | "state" | "postcode" | "lat" | "lng">;
const normalise = (value: string) =>
  value
    .toLowerCase()
    .replace(/[,\s]+/g, " ")
    .trim();
const places = new Map<string, Place[]>();
const byPostcode = new Map<string, Place[]>();
export const LOCALITY_LABELS: PlaceLabel[] = [];

function indexPlace(place: Place, primary = true) {
  const { suburb, state, postcode } = place;
  const aliases = [`${suburb} ${postcode}`, `${suburb} ${state} ${postcode}`];
  if (primary) aliases.push(suburb, `${suburb} ${state}`);
  for (const alias of aliases) {
    const key = normalise(alias);
    const matches = places.get(key) || [];
    if (!matches.some((m) => m.state === state && m.postcode === postcode)) matches.push(place);
    places.set(key, matches);
  }
}

// Use all mapped localities, even if no clinic is listed there. Deduplicate
// matching display labels without dropping a postcode shared across states.
for (const [postcode, entries] of Object.entries(POSTCODES_INDEX)) {
  const group: Place[] = [];
  for (const [suburb, state, lat, lng, primary] of entries) {
    if (group.some((p) => p.state === state && p.suburb === suburb)) continue;
    const place = { suburb, state, postcode, lat, lng };
    group.push(place);
    LOCALITY_LABELS.push([suburb, state, postcode]);
    indexPlace(place, primary);
    if (
      (suburb === "Darwin City" && state === "NT") ||
      (suburb === "Brisbane City" && state === "QLD") ||
      (suburb === "Canberra Central" && state === "ACT")
    ) {
      indexPlace({ ...place, suburb: suburb.split(" ")[0] });
    }
  }
  byPostcode.set(postcode, group);
}
// Preserve lookups for clinic-specific aliases without advertising them as suburbs.
for (const sub of ALL_SUBURBS) {
  if (!places.has(normalise(`${sub.suburb} ${sub.state} ${sub.postcode}`))) indexPlace(sub);
}

export function searchClinics(params: {
  q?: string;
  state?: string;
  category?: string;
  bulkOnly?: boolean;
  billing?: BillingOption;
  visitor?: VisitOption;
  evidence?: EvidenceOption;
  newPatientsOnly?: boolean;
  localOnly?: boolean;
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
  alternatives?: PlaceLabel[];
  postcodeAreas?: PlaceLabel[];
  approximate?: boolean;
  localCount?: number;
  localArea?: string;
  billingCounts?: BillingCounts;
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

  let local: (Pick<Place, "postcode" | "state"> & { suburb?: string }) | undefined;
  let approximate = false;
  let postcodeAreas: PlaceLabel[] | undefined;
  if (q && targetLat === undefined) {
    const areas = byPostcode.get(q)?.filter((p) => !stateCode || p.state === stateCode);
    if (areas?.length) {
      const states = new Set(areas.map((p) => p.state));
      postcodeAreas = areas.map((p) => [p.suburb, p.state, p.postcode]);
      // Never average separate states into a single (possibly remote) location.
      if (states.size > 1) return { results: [], total: 0, alternatives: postcodeAreas };
      const first = areas[0];
      local = { state: first.state, postcode: first.postcode };
      targetLat = areas.reduce((sum, p) => sum + p.lat, 0) / areas.length;
      targetLng = areas.reduce((sum, p) => sum + p.lng, 0) / areas.length;
      approximate = areas.length > 1;
      resolvedLocation = [approximate ? "" : first.suburb, first.state, first.postcode].filter(Boolean).join(" ");
    } else {
      const matches = (places.get(normalise(q)) || []).filter((s) => !stateCode || s.state === stateCode);
      if (matches.length > 1) {
        return { total: 0, results: [], alternatives: matches.map((s) => [s.suburb, s.state, s.postcode]) };
      }
      if (matches.length === 1) {
        const match = matches[0];
        local = match;
        targetLat = match.lat;
        targetLng = match.lng;
        resolvedLocation = `${match.suburb} ${match.state} ${match.postcode}`;
      }
    }
  }

  const filtered: ClinicWithDistance[] = [];
  const counts: BillingCounts = { all: 0, general: 0, conditional: 0, review: 0, private: 0 };
  const gpOnly = cat === "gp" || cat === "bulk-billing-gp";
  const now = Date.now();
  let localCount = 0;
  const isLocal = (c: Clinic) =>
    !!local &&
    c.state === local.state &&
    c.postcode === local.postcode &&
    (!local.suburb || normalise(c.suburb) === normalise(local.suburb));
  for (const listing of ALL_CLINICS) {
    if (stateCode && listing.state !== stateCode) continue;
    if (cat && listing.category !== cat && listing.categorySlug !== cat) continue;
    if (chineseOnly && !listing.speaksChinese) continue;
    if (weekendOnly && !(listing.openWeekends || listing.openSaturday || listing.openSunday || listing.open7Days))
      continue;
    if (onlineBookingOnly && !listing.bookingUrl) continue;
    let distanceKm: number | undefined;
    if (targetLat !== undefined && targetLng !== undefined) {
      const dist = haversineKm(targetLat, targetLng, listing.lat, listing.lng);
      // A locality is an address match, not a circle. Include its whole area
      // when explicitly selected even for geographically large postcodes.
      if (params.localOnly && local ? !isLocal(listing) : dist > (params.radiusKm ?? 25)) continue;
      distanceKm = Math.round(dist * 10) / 10;
    } else if (q) {
      const hay = [
        listing.name,
        listing.suburb,
        listing.postcode,
        listing.address,
        listing.state,
        listing.categoryLabel,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) continue;
    }
    const c = currentGP(listing, now);
    if (bulkOnly && c.billingStatus !== "100_percent_bulk_billing") continue;
    if (gpOnly) {
      if (params.evidence && !sourceMatches(c.gpEvidence, params.evidence)) continue;
      if (params.visitor && !visitMatches(c.gpEvidence, params.visitor, weekendOnly)) continue;
      if (params.newPatientsOnly && c.acceptingNewPatients !== true) continue;
      const group = billingGroup(c.gpEvidence);
      counts.all++;
      counts[group]++;
      if (params.billing && group !== params.billing) continue;
    }
    if (isLocal(c)) localCount++;
    filtered.push(distanceKm === undefined ? c : { ...c, distanceKm });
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
    postcodeAreas,
    approximate,
    ...(local ? { localCount, localArea: local.suburb || local.postcode } : {}),
    ...(gpOnly ? { billingCounts: counts } : {}),
  };
}
