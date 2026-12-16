import { connection } from "next/server";
import { cache } from "react";
import { omitFromIndex } from "@/lib/search-index";
import Link from "next/link";
import { FeeExample } from "@/components/FeeExample";
import { NearMeFinder } from "@/components/NearMeFinder";
import { Crumbs } from "@/components/seo/SeoParts";
import { FeeLinks } from "./FeeQuestionView";
import { formatClinicDistance } from "@/lib/clinic-distance";
import { hasLocality, getSuburb, gpAreaResults, searchClinics, STATE_META } from "@/lib/clinics";
import { feeArea, localGPPath, localFeePages } from "@/lib/fee-questions";
import { buildAlternates, buildZhAlternates, localizeStateName, withLocale, type Locale } from "@/lib/i18n";

export function gpArea(state: string, slug: string, category: string) {
  if (category !== "bulk-billing-gp") return;
  const featured = feeArea(state, slug, category);
  const entry = getSuburb(state, slug);
  const area = featured || (entry && hasLocality(entry) && { name: entry.suburb, suburb: entry.suburb, postcode: entry.postcode });
  if (area && STATE_META[state]) return { ...area, state: STATE_META[state], featured: !!featured };
}

type Area = NonNullable<ReturnType<typeof gpArea>>;
// Share one result between the head and body for this request only.
const loadGPs = cache(gpAreaResults);
const areaQuery = (area: Area) => [area.suburb, area.state.code, area.postcode].join(" ");
export function areaMeta(area: Area, slug: string, locale: Locale) {
  const zh = locale === "zh";
  const location = [area.name, area.state.code, area.postcode].join(" ");
  if (!loadGPs(areaQuery(area)).result.total) return { robots: omitFromIndex };
  const path = "/" + area.state.slug + "/" + slug + "/bulk-billing-gp";
  const title = zh ? location + " 附近 GP 与免自付条件" : "Bulk billing GPs near " + location;
  const description = zh
    ? "按距离查找 " + location + " 附近的家庭医生。查看免自付条件，直接致电或在线预约。"
    : "Find the closest GPs to " +
      location +
      ". Check bulk billing conditions, call a clinic or book online where available.";
  const alternates = zh ? buildZhAlternates(path) : buildAlternates(path);
  return {
    title,
    description,
    alternates,
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      locale: zh ? "zh_CN" : "en_AU",
      siteName: "TrueBulkBill AU",
    },
  };
}

export async function LocalGPView({ area, slug, locale }: { area: Area; slug: string; locale: Locale }) {
  const zh = locale === "zh";
  const t = (en: string, cn: string) => (zh ? cn : en);
  const { state, featured } = area;
  const directory = "/" + state.slug + "/" + slug;
  const query = areaQuery(area);
  const initial = loadGPs(query);
  // Serve time-limited clinic confirmations at request time, like DirectoryClinicCard.
  if (featured || initial.result.results.some((c) => c.gpEvidence?.confirmation)) await connection();
  const close = searchClinics({ q: query, category: "gp", radiusKm: 2, limit: 1 });
  const nearest = initial.result.results[0]?.distanceKm;
  const path = directory + "/bulk-billing-gp";
  const hasDirectory = !!getSuburb(state.slug, slug);
  return (
    <div className="fee-page gp-area-page" lang={zh ? "zh-Hans-AU" : "en-AU"}>
      <Crumbs
        locale={locale}
        trail={[
          { name: localizeStateName(state.code, state.name, locale), path: "/" + state.slug },
          { name: area.name + " " + area.postcode, path },
        ]}
      />
      <header className="fee-head area-head">
        <h1>{zh ? area.name + " 附近的家庭医生" : "Bulk billing GPs near " + area.name}</h1>
        {initial.localOnly ? (
          <p>
            {t(
              "No listed GPs within 25 km of the area reference point. Showing clinics with a local address.",
              "区域参考点 25 公里内暂无记录，已列出地址在本区的诊所。",
            )}
          </p>
        ) : initial.result.total > 0 && !initial.result.listingCentre ? (
          <p>
            {close.total > 0 &&
              t(
                close.total + (close.total === 1 ? " clinic" : " clinics") + " within 2 km · ",
                "城区中心 2 公里内 " + close.total + " 家 · ",
              )}
            {nearest != null &&
              t(
                "Closest " + formatClinicDistance(nearest, locale),
                "最近约 " + formatClinicDistance(nearest, locale),
              )}
          </p>
        ) : null}
      </header>
      <NearMeFinder context="area" initial={initial} locale={locale} />
      {featured && <FeeExample example={slug} locale={locale} />}
      {(featured || hasDirectory) && (
        <nav className="area-nav" aria-label={t("Local directories", "附近诊所名录")}>
          {hasDirectory && (
            <Link href={withLocale(locale, directory)}>
              {t("All services in " + area.suburb, "查看 " + area.suburb + " 本区所有医疗服务")}
            </Link>
          )}
          {featured &&
            Object.entries(localFeePages)
              .filter(([key]) => key !== slug)
              .map(([key, item]) => (
                <Link key={key} href={withLocale(locale, localGPPath(key))}>
                  {item.name} {item.postcode}
                </Link>
              ))}
        </nav>
      )}
      <FeeLinks locale={locale} areas={false} />
    </div>
  );
}
