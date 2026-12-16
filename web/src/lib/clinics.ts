import feeSnapshot from "@/data/gp-fees.json";
import confirmations from "@/data/practice-confirmations.json";
import {
  applyGPFees,
  directoryStats,
  currentGP,
  billingGroup,
  sourceMatches,
  visitMatches,
  openOn, matchesPatient, withAppointment,
  type AgeOption, type CardOption, type DayOption,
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

const POSTCODES_INDEX = postcodesRaw as unknown as Record<string, Area[]>;
const suburbKey = (state: string, slug: string) => state.toLowerCase() + "/" + slug;

// A suburb name can also be a street or shopping centre. Trust the longest
// locality immediately before a matching state and postcode, never a name
// earlier in the address. Preserve source identifiers, links and coordinates.
function groupGPAddresses(clinics: Clinic[], source: SuburbSummary[]) {
  const areas = new Map(source.map((s) => [suburbKey(s.state, s.suburbSlug), { ...s }]));
  const changed = new Set<SuburbSummary>();
  const resolved = clinics.map((c) => {
    if (c.category !== "gp") return c;
    const address = c.address.toUpperCase().replace(/[,\s]+/g, " ").trim();
    const suffix = " " + c.state + " " + c.postcode;
    if (!address.endsWith(suffix)) return c;
    const street = address.slice(0, -suffix.length);
    const match = POSTCODES_INDEX[c.postcode]
      ?.filter(([name, state]) => state === c.state && street.endsWith(" " + name.toUpperCase()))
      .sort(([a], [b]) => b.length - a.length)[0];
    if (!match || match[0].toLowerCase() === c.suburb.toLowerCase()) return c;
    const previous = areas.get(suburbKey(c.state, c.suburbSlug));
    if (!previous) return c;
    const [suburb, , lat, lng] = match;
    const suburbSlug = suburb.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const key = suburbKey(c.state, suburbSlug);
    const next = areas.get(key) ?? {
      state: c.state, stateSlug: previous.stateSlug, stateName: previous.stateName, suburb, suburbSlug,
      postcode: c.postcode, lat, lng, totalClinics: 0, gpCount: 0, uccCount: 0, mriCount: 0, petCount: 0,
      womensHealthCount: 0, mentalHealthCount: 0,
    };
    areas.set(key, next);
    previous.totalClinics--;
    previous.gpCount--;
    next.totalClinics++;
    next.gpCount++;
    changed.add(previous);
    changed.add(next);
    return { ...c, suburb, suburbSlug };
  });
  // A directory's representative point may have come from the moved record.
  // Prefer the independent locality reference, including for legacy URLs.
  const byName = new Map([...changed].map((s) => [s.state + "/" + s.suburb.toLowerCase(), s]));
  const centres = new Map<SuburbSummary, Pick<SuburbSummary, "postcode" | "lat" | "lng"> | null>();
  for (const [postcode, points] of Object.entries(POSTCODES_INDEX)) {
    for (const [name, state, lat, lng, primary] of points) {
      if (primary === false) continue;
      const area = byName.get(state + "/" + name.toLowerCase());
      if (area) centres.set(area, centres.has(area) ? null : { postcode, lat, lng });
    }
  }
  for (const [area, point] of centres) if (point) Object.assign(area, point);
  const all = [...areas.values()];
  return { clinics: resolved, active: all.filter((s) => s.totalClinics > 0), aliases: all.filter((s) => !s.totalClinics) };
}

const grouped = groupGPAddresses(clinicsRaw as Clinic[], suburbsRaw as SuburbSummary[]);
const directory = applyGPFees(
  grouped.clinics,
  grouped.active,
  statsRaw as DatasetStats,
  feeSnapshot as Parameters<typeof applyGPFees>[3],
  confirmations,
);
// A source can have a provisional location ("TBC") and even coordinates
// before an address is published. Never advertise that as a real suburb.
export function hasLocality(place: Pick<SuburbSummary, "suburbSlug" | "postcode">) {
  return /^\d{4}$/.test(place.postcode) && !!place.suburbSlug &&
    !/^(tbc|tba|tbd|unknown|to-be-confirmed)$/i.test(place.suburbSlug);
}

export function hasClinicAddress(clinic: Clinic) {
  return hasLocality(clinic) && !!clinic.address.trim() &&
    !/^(tbc|tba|tbd|unknown|to be confirmed)$/i.test(clinic.address.trim());
}

// Preserve the original IDs and URLs. Only collapse a numbered duplicate GP
// when every field except ID and slug matches, including contact and evidence.
// A shared name, location or brand alone is never sufficient.
const CLINIC_BY_SLUG = new Map(directory.clinics.map((c) => [c.slug, c]));
const CLINIC_BY_ID = new Map(directory.clinics.map((c) => [c.id, c]));
const aliases = new Map<string, string>();
function duplicateOf(clinic: Clinic) {
  if (clinic.category !== "gp") return;
  const base = clinic.slug.replace(/-\d+$/, "");
  const original = base !== clinic.slug && CLINIC_BY_SLUG.get(base);
  if (!original || original.name !== clinic.name) return;
  const { id, slug } = original;
  if (JSON.stringify(original) === JSON.stringify({ ...clinic, id, slug })) return base;
}

export function canonicalClinicSlug(slug: string) {
  return aliases.get(slug) ?? slug;
}

export const ALL_CLINICS = directory.clinics.filter((c) => {
  if (!hasClinicAddress(c)) return false;
  const original = duplicateOf(c);
  if (original) aliases.set(c.slug, original);
  return !original;
});

const activeAreas = new Map<string, SuburbSummary>();
const SUBURB_BY_KEY = new Map(
  [...grouped.aliases, ...directory.suburbs].map((s) => [suburbKey(s.state, s.suburbSlug), s]),
);
const countKey = {
  gp: "gpCount", "urgent-care": "uccCount", "mri-imaging": "mriCount", "pet-imaging": "petCount",
  "womens-health": "womensHealthCount", "mental-health": "mentalHealthCount",
} as const;
for (const c of ALL_CLINICS) {
  const key = suburbKey(c.state, c.suburbSlug);
  const source = SUBURB_BY_KEY.get(key);
  if (!source || !hasLocality(source)) continue;
  const area = activeAreas.get(key) ?? {
    ...source, totalClinics: 0, gpCount: 0, uccCount: 0, mriCount: 0, petCount: 0,
    womensHealthCount: 0, mentalHealthCount: 0,
  };
  area.totalClinics++;
  area[countKey[c.category]]++;
  activeAreas.set(key, area);
}
export const ALL_SUBURBS = directory.suburbs.flatMap((s) => {
  const key = suburbKey(s.state, s.suburbSlug);
  const area = activeAreas.get(key);
  if (!area) return [];
  SUBURB_BY_KEY.set(key, area);
  return [area];
});
export const DATASET_STATS = directoryStats(ALL_CLINICS, ALL_SUBURBS, directory.stats);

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
      nearby.push({ ...currentGP(c), distanceKm: dist });
    }
  }
  nearby.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

  return { exact, nearby: nearby.slice(0, 18), suburb: sub };
}

type Place = Pick<SuburbSummary, "suburb" | "state" | "postcode" | "lat" | "lng"> & { listingCentre?: boolean };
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
for (const sub of SUBURB_BY_KEY.values()) {
  if (!places.has(normalise(`${sub.suburb} ${sub.state} ${sub.postcode}`))) indexPlace({ ...sub, listingCentre: true });
}

export function searchClinics(params: {
  q?: string;
  state?: string;
  category?: string;
  bulkOnly?: boolean;
  billing?: BillingOption;
  visitor?: VisitOption;
  age?: AgeOption;
  card?: CardOption;
  day?: DayOption;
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
  listingCentre?: boolean;
  localOutsideRadius?: boolean;
  addressOnly?: boolean;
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
  let listingCentre = false;
  let localOutsideRadius = false;
  let postcodeAreas: PlaceLabel[] | undefined;
  if (q && targetLat === undefined) {
    // Normalise common address formats before falling back to a clinic name.
    // A partial or unknown postcode must never match street numbers nationwide.
    const lookup = normalise(q)
      .replace(/ australia$/, "")
      .replace(/^(\d{4}) (.+)$/, "$2 $1")
      .replace(/ (\d{4}) (act|nsw|nt|qld|sa|tas|vic|wa)$/, " $2 $1")
      .replace(/^glen ?huntley(?= |$)/, "glen huntly");
    const postal = /^(?:(act|nsw|nt|qld|sa|tas|vic|wa) )?(\d+)$/.exec(lookup);
    const region = postal?.[1]?.toUpperCase();
    const areas = postal && byPostcode.get(postal[2])?.filter(
      (p) => (!region || p.state === region) && (!stateCode || p.state === stateCode),
    );
    if (postal && !areas?.length) return { results: [], total: 0 };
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
      const matches = (places.get(lookup) || []).filter((s) => !stateCode || s.state === stateCode);
      if (matches.length > 1) {
        return { total: 0, results: [], alternatives: matches.map((s) => [s.suburb, s.state, s.postcode]) };
      }
      if (matches.length === 1) {
        const match = matches[0];
        local = match;
        listingCentre = !!match.listingCentre;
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
    if (onlineBookingOnly && !listing.bookingUrl) continue;
    let distanceKm: number | undefined;
    if (targetLat !== undefined && targetLng !== undefined) {
      const dist = haversineKm(targetLat, targetLng, listing.lat, listing.lng);
      // A locality is an address match, not a circle. Include its whole area
      // when explicitly selected even for geographically large postcodes.
      if (params.localOnly && local) {
        if (!isLocal(listing)) continue;
      } else if (dist > (params.radiusKm ?? 25)) {
        if (!localOutsideRadius && isLocal(listing)) localOutsideRadius = true;
        continue;
      }
      distanceKm = dist;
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
    let c = currentGP(listing, now);
    if (c.gpEvidence?.hours) {
      const openSaturday = openOn(c, "sat");
      const openSunday = openOn(c, "sun");
      c = { ...c, openSaturday, openSunday, openWeekends: openSaturday || openSunday,
        open7Days: !!c.open7Days && openSaturday && openSunday };
    }
    if (weekendOnly && !(c.openWeekends || c.openSaturday || c.openSunday || c.open7Days)) continue;
    if (gpOnly) {
      if (params.evidence && !sourceMatches(c.gpEvidence, params.evidence)) continue;
      if (params.visitor && !visitMatches(c.gpEvidence, params.visitor, weekendOnly)) continue;
      if (!matchesPatient(c.gpEvidence, params.age, params.card)) continue;
      if (params.newPatientsOnly && c.acceptingNewPatients !== true) continue;
      if (params.day === "sat" || params.day === "sun") {
        if (!openOn(c, params.day)) continue;
        c = withAppointment(c, params.day);
      }
      if (bulkOnly && c.billingStatus !== "100_percent_bulk_billing") continue;
      const group = billingGroup(c.gpEvidence);
      counts.all++;
      counts[group]++;
      if (params.billing && group !== params.billing) continue;
    }
    if (!gpOnly && bulkOnly && c.billingStatus !== "100_percent_bulk_billing") continue;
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

  // In some remote localities every listed address is far outside the
  // default search circle. Do not present a precise distance from that
  // reference point as though the person were at the centre of town.
  const addressOnly = !!(params.localOnly && local && (filtered[0]?.distanceKm ?? 0) > 25);
  return {
    total: filtered.length,
    // Compare exact distances first. Rounding before sorting used to pick the wrong
    // practice when several clinics fell into the same 100 m band.
    results: filtered.slice(0, limit).map((clinic) => {
      if (clinic.distanceKm == null) return clinic;
      // A lone listing can be its own reference point when the locality
      // lacks an independent coordinate. Do not show a fictitious 0 m.
      if (addressOnly || (listingCentre && clinic.distanceKm < 0.01)) {
        const { distanceKm: _distance, ...listing } = clinic;
        return listing;
      }
      const precision = clinic.distanceKm < 1 ? 100 : 10;
      return { ...clinic, distanceKm: Math.round(clinic.distanceKm * precision) / precision };
    }),
    resolvedLocation,
    postcodeAreas,
    approximate,
    ...(addressOnly ? { addressOnly: true } : {}),
    ...(listingCentre ? { listingCentre: true } : {}),
    ...(localOutsideRadius ? { localOutsideRadius: true } : {}),
    ...(local ? { localCount, localArea: local.suburb || local.postcode } : {}),
    ...(gpOnly ? { billingCounts: counts } : {}),
  };
}

// Use the same ranked first page on direct suburb links and interactive searches.
// A large rural locality can have practices well beyond its reference point.
export function gpAreaResults(query: string) {
  const options = { q: query, category: "gp", limit: 5 };
  const result = searchClinics(options);
  if (result.total === 0 && result.localOutsideRadius) {
    return { query, result: searchClinics({ ...options, localOnly: true }), localOnly: true };
  }
  return { query, result, localOnly: false };
}
