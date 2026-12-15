import type { Locale } from "./i18n";

// Display estimates consistently on cards, nearby alternatives and map pins.
export function formatClinicDistance(distance: number, locale: Locale) {
  const metres = Math.round(distance * 100) * 10;
  if (metres < 1000) return (metres < 10 ? "< 10" : metres) + (locale === "zh" ? " 米" : " m");
  return Math.round(distance * 10) / 10 + (locale === "zh" ? " 公里" : " km");
}
