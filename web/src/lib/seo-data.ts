import {
  ALL_CLINICS,
  ALL_SUBURBS,
  DATASET_STATS,
  STATE_META,
  getSuburb,
  haversineKm,
  type Clinic,
  type ClinicWithDistance,
  type SuburbSummary,
} from "@/lib/clinics";
import { CITY_RADIUS_KM, getCityMeta, type CityMeta } from "@/lib/cities";

/**
 * Server-only helpers for the SEO landing pages.
 * Every number rendered on those pages is computed here from the clinic dataset — nothing is hardcoded.
 */

export function fmt(n: number): string {
  return n.toLocaleString("en-AU");
}

/** Year of the current data sync, e.g. "2026" — used in titles instead of a hardcoded year. */
export const DATA_YEAR = DATASET_STATS.dataDate.slice(0, 4);

export interface ClinicCounts {
  total: number;
  gpCount: number;
  uccCount: number;
  mriCount: number;
  petCount: number;
  weekendCount: number;
  open7Count: number;
  chineseCount: number;
  onlineBookingCount: number;
}

/** GP counts include every listed GP regardless of billing status. */
export function countClinics(list: Clinic[]): ClinicCounts {
  const counts: ClinicCounts = {
    total: list.length,
    gpCount: 0,
    uccCount: 0,
    mriCount: 0,
    petCount: 0,
    weekendCount: 0,
    open7Count: 0,
    chineseCount: 0,
    onlineBookingCount: 0,
  };
  for (const c of list) {
    if (c.category === "gp") counts.gpCount++;
    else if (c.category === "urgent-care") counts.uccCount++;
    else if (c.category === "mri-imaging") counts.mriCount++;
    else if (c.category === "pet-imaging") counts.petCount++;
    if (c.openWeekends === true) counts.weekendCount++;
    if (c.open7Days === true) counts.open7Count++;
    if (c.speaksChinese === true) counts.chineseCount++;
    if (c.bookingUrl) counts.onlineBookingCount++;
  }
  return counts;
}

export interface CityData {
  city: CityMeta;
  /** Every clinic within CITY_RADIUS_KM of the CBD, closest first. */
  clinics: ClinicWithDistance[];
  counts: ClinicCounts;
  /** Suburbs whose centre is within CITY_RADIUS_KM, most clinics first. */
  suburbs: SuburbSummary[];
}

const CITY_CACHE = new Map<string, CityData>();

export function getCityData(slug: string): CityData | undefined {
  const city = getCityMeta(slug);
  if (!city) return undefined;
  const cached = CITY_CACHE.get(city.slug);
  if (cached) return cached;

  const clinics: ClinicWithDistance[] = [];
  for (const c of ALL_CLINICS) {
    const dist = haversineKm(city.lat, city.lng, c.lat, c.lng);
    if (dist <= CITY_RADIUS_KM) clinics.push({ ...c, distanceKm: Math.round(dist * 10) / 10 });
  }
  clinics.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || a.name.localeCompare(b.name));

  const suburbs = ALL_SUBURBS.filter(
    (s) => haversineKm(city.lat, city.lng, s.lat, s.lng) <= CITY_RADIUS_KM
  ).sort((a, b) => b.totalClinics - a.totalClinics || a.suburb.localeCompare(b.suburb));

  const data: CityData = { city, clinics, counts: countClinics(clinics), suburbs };
  CITY_CACHE.set(city.slug, data);
  return data;
}

export interface StateGroup {
  code: string;
  slug: string;
  name: string;
  clinics: Clinic[];
}

/** Groups clinics by state/territory, largest group first. States with zero clinics are omitted. */
export function groupByState(list: Clinic[]): StateGroup[] {
  const groups: StateGroup[] = [];
  for (const st of Object.values(STATE_META)) {
    const clinics = list.filter((c) => c.state === st.code);
    if (clinics.length > 0) groups.push({ code: st.code, slug: st.slug, name: st.name, clinics });
  }
  return groups.sort((a, b) => b.clinics.length - a.clinics.length || a.name.localeCompare(b.name));
}

export interface SuburbCount {
  suburb: SuburbSummary;
  count: number;
}

/** Suburbs with the most clinics in the given list. Only suburbs that have a live suburb page are returned. */
export function topSuburbs(list: Clinic[], limit: number): SuburbCount[] {
  const tally = new Map<string, number>();
  for (const c of list) {
    const key = c.state.toLowerCase() + "/" + c.suburbSlug;
    tally.set(key, (tally.get(key) || 0) + 1);
  }
  const out: SuburbCount[] = [];
  for (const [key, count] of tally) {
    const [stateSlug, suburbSlug] = key.split("/");
    const suburb = getSuburb(stateSlug, suburbSlug);
    if (suburb) out.push({ suburb, count });
  }
  return out
    .sort((a, b) => b.count - a.count || a.suburb.suburb.localeCompare(b.suburb.suburb))
    .slice(0, limit);
}

export function byCategory(list: Clinic[], category: Clinic["category"]): Clinic[] {
  return list.filter((c) => c.category === category);
}

export const MRI_CLINICS: Clinic[] = byCategory(ALL_CLINICS, "mri-imaging");
export const UCC_CLINICS: Clinic[] = byCategory(ALL_CLINICS, "urgent-care");
export const GP_CLINICS: Clinic[] = byCategory(ALL_CLINICS, "gp");
export const WEEKEND_CLINICS: Clinic[] = ALL_CLINICS.filter((c) => c.openWeekends === true);
export const CHINESE_CLINICS: Clinic[] = ALL_CLINICS.filter((c) => c.speaksChinese === true);

/** How many clinics had a reachable website we could read (the denominator for weekend/language flags). */
export const WEBSITE_CHECKED_COUNT: number = ALL_CLINICS.filter((c) => Boolean(c.websiteVerifiedAt)).length;

export function sortBySuburb<T extends Clinic>(list: T[]): T[] {
  return [...list].sort((a, b) => a.suburb.localeCompare(b.suburb) || a.name.localeCompare(b.name));
}

/** Weekend ordering: 7-day clinics first, then clinics with a direct booking link, then by suburb. */
export function sortForWeekend<T extends Clinic>(list: T[]): T[] {
  const rank = (c: Clinic) => (c.open7Days ? 0 : 2) + (c.bookingUrl ? 0 : 1);
  return [...list].sort(
    (a, b) => rank(a) - rank(b) || a.suburb.localeCompare(b.suburb) || a.name.localeCompare(b.name)
  );
}
