import type { Clinic } from "@/lib/clinics";
import { SITE_URL, withLocale, type Locale } from "@/lib/i18n";

export interface Faq {
  q: string;
  a: string;
}

export interface Crumb {
  name: string;
  path: string;
}

export function absUrl(locale: Locale, path: string): string {
  return SITE_URL + withLocale(locale, path);
}

export function breadcrumbLd(locale: Locale, trail: Crumb[]) {
  const items = [{ name: locale === "zh" ? "首页" : "Home", path: "/" }, ...trail];
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absUrl(locale, item.path),
    })),
  };
}

/** FAQPage node. Pass the same array that is rendered visibly on the page. */
export function faqLd(faqs: Faq[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/** ItemList of clinics. numberOfItems always equals the number of items actually listed. */
export function clinicListLd(locale: Locale, name: string, clinics: Clinic[]) {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: clinics.length,
    itemListElement: clinics.map((c, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "MedicalClinic",
        name: c.name,
        address: c.address,
        telephone: c.phone || undefined,
        url: absUrl(locale, "/clinic/" + c.slug),
      },
    })),
  };
}

/** ItemList of on-page sections (used when a clinic list is too long to inline as JSON-LD). */
export function sectionListLd(name: string, sections: { name: string; url: string }[]) {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: sections.length,
    itemListElement: sections.map((s, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: s.name,
      url: s.url,
    })),
  };
}

export function ldGraph(...nodes: object[]) {
  return { "@context": "https://schema.org", "@graph": nodes };
}
