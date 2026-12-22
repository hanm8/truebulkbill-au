import type { Metadata } from "next";
import { canonicalClinicSlug, hasLocality, hasClinicAddress, getClinicBySlug, getClinicsForSuburb, type SuburbSummary } from "./clinics";
import { buildAlternates, buildZhAlternates, type Locale } from "./i18n";
import { clinicSnippet } from "./clinic-snippet";
import { omitFromIndex } from "./search-index";

function page(locale: Locale, path: string, title: string, description: string): Metadata {
  const alternates = locale === "zh" ? buildZhAlternates(path) : buildAlternates(path);
  return {
    title,
    description,
    alternates: { ...alternates, types: {
      "text/markdown": alternates.canonical.replace(/^(https?:\/\/[^/]+)/, "$1/read") + ".md",
    } },
    openGraph: {
      type: "website",
      siteName: "TrueBulkBill AU",
      locale: locale === "zh" ? "zh_CN" : "en_AU",
      url: alternates.canonical,
      title,
      description,
    },
  };
}

export function suburbHeading(s: SuburbSummary, locale: Locale) {
  const zh = locale === "zh";
  const label = s.gpCount && s.gpCount === s.totalClinics ? (zh ? "家庭医生" : s.gpCount === 1 ? "GP" : "GPs")
    : s.gpCount > 0 ? (zh ? "家庭医生与诊所" : "GPs & clinics")
    : !s.totalClinics ? (zh ? "附近的诊所" : "Clinics")
    : s.uccCount === s.totalClinics ? (zh ? "紧急护理" : "Urgent care")
    : s.mriCount === s.totalClinics ? (zh ? "MRI 检查" : "MRI scans")
    : s.petCount === s.totalClinics ? (zh ? "PET 检查" : "PET scans")
    : (zh ? "医疗服务" : "Health services");
  if (zh) return s.suburb + " " + label;
  return label + (s.totalClinics ? " in " : " near ") + s.suburb;
}

export function suburbMetadata(state: string, slug: string, locale: Locale): Metadata {
  const { exact, nearby, suburb } = getClinicsForSuburb(state, slug);
  if (!suburb) return {};
  if (!hasLocality(suburb) || !(exact.length || nearby.length)) return { robots: omitFromIndex };

  const location = [suburb.suburb, suburb.state, suburb.postcode].join(" ");
  const zh = locale === "zh";
  const heading = suburbHeading(suburb, locale);
  const title = zh
    ? heading.replace(suburb.suburb, location) + (suburb.gpCount ? " · 查询免自付条件" : "")
    : heading + " " + suburb.state + " " + suburb.postcode + (suburb.gpCount ? " – Check bulk billing" : "");
  const nearbyText = nearby.length
    ? (zh ? "另列 10 公里内的 " + nearby.length + " 家附近机构。"
      : " See " + nearby.length + " nearby " + (nearby.length === 1 ? "listing" : "listings") + " within 10 km.")
    : "";
  let description: string;
  if (exact.length === 1) {
    const clinic = exact[0];
    const action = clinic.bookingUrl ? (zh ? "查看预约链接和路线" : "Find the booking link and directions")
      : clinic.phone ? (zh ? "查看电话和路线" : "Find the phone number and directions")
      : (zh ? "查看地址和路线" : "Find the address and directions");
    description = zh ? location + " 的 " + clinic.name + "。" + action + "。" + nearbyText
      : clinic.name + " in " + location + ". " + action + "." + nearbyText;
  } else if (exact.length) {
    const gp = suburb.gpCount ? (zh ? "，其中 GP 诊所 " + suburb.gpCount + " 家"
      : ", including " + suburb.gpCount + (suburb.gpCount === 1 ? " GP practice" : " GP practices")) : "";
    description = zh ? "查看 " + location + " 的 " + exact.length + " 家医疗机构" + gp + "。" + nearbyText
      : "Explore " + exact.length + " health services in " + location + gp + "." + nearbyText;
  } else {
    description = zh ? location + " 本区暂无收录机构。" + nearbyText
      : "No clinic is listed in " + location + "." + nearbyText;
  }
  if (suburb.gpCount) {
    description += zh ? "预约前请向诊所确认是否符合免自付条件。" : " Confirm bulk billing before booking.";
  }
  return page(locale, "/" + suburb.stateSlug + "/" + suburb.suburbSlug, title, description);
}

export function clinicMetadata(slug: string, locale: Locale): Metadata {
  const clinic = getClinicBySlug(slug);
  if (!clinic) return {};
  const zh = locale === "zh";
  if (!hasClinicAddress(clinic)) {
    return { title: clinic.name + (zh ? " · 地址待确认" : " – Address unconfirmed"), robots: omitFromIndex };
  }
  const path = "/clinic/" + canonicalClinicSlug(clinic.slug);
  const { title, description } = clinicSnippet(clinic, locale);
  return page(locale, path, title, description);
}
