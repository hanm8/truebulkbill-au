import { connection } from "next/server";
import Link from "next/link";
import { FeeExample } from "@/components/FeeExample";
import { NearMeFinder } from "@/components/NearMeFinder";
import { Crumbs } from "@/components/seo/SeoParts";
import { FeeLinks } from "./FeeQuestionView";
import { searchClinics } from "@/lib/clinics";
import { feeArea, localGPPath, localFeePages } from "@/lib/fee-questions";
import { buildAlternates, buildZhAlternates, withLocale, type Locale } from "@/lib/i18n";

type Area = NonNullable<ReturnType<typeof feeArea>>;
export function areaMeta(area: Area, slug: string, locale: Locale) {
  const zh = locale === "zh",
    location = area.name + " VIC " + area.postcode;
  const path = localGPPath(slug);
  const title = zh
    ? location + " 附近 GP 与 Bulk Billing 收费"
    : "Bulk billing doctors near " + area.name + " " + area.postcode;
  const description = zh
    ? "按距离查找 " + location + " 附近诊所。比较 GP 全额结算、附加条件和待确认收费，直接致电或在线预约。"
    : "Find GPs near " +
      location +
      ". Compare bulk billing, patient restrictions and fees. Check clinic sources, call reception or book online where available.";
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
  // Return up-to-date confirmation badges on every first load, including for crawlers.
  await connection();
  const zh = locale === "zh",
    t = (en: string, cn: string) => (zh ? cn : en);
  const query = area.suburb + " VIC " + area.postcode;
  const options = { q: query, category: "gp" };
  const result = searchClinics({ ...options, limit: 8 });
  const close = searchClinics({ ...options, radiusKm: 2, limit: 1 });
  const localCount = result.localCount ?? 0;
  return (
    <div className="fee-page gp-area-page" lang={zh ? "zh-Hans-AU" : "en-AU"}>
      <Crumbs
        locale={locale}
        trail={[
          { name: zh ? "维多利亚州" : "Victoria", path: "/vic" },
          { name: area.name + " " + area.postcode, path: localGPPath(slug) },
        ]}
      />
      <header className="fee-head area-head">
        <h1>{zh ? area.name + " 附近 GP 与全额结算" : "Bulk billing doctors near " + area.name}</h1>
        <p>
          {localCount
            ? t(localCount + " listed in " + area.name, "本区收录 " + localCount + " 家")
            : t("None listed in " + area.name + " yet", "本区暂未收录")}
          {" · "}
          {t(close.total + " within 2 km", "城区中心 2 公里内 " + close.total + " 家")}
        </p>
      </header>
      <FeeExample example={slug} locale={locale} />
      <NearMeFinder context="area" initial={{ query, result }} locale={locale} />
      <nav className="area-nav" aria-label={t("Other Melbourne areas", "墨尔本其他地区")}>
        {Object.entries(localFeePages)
          .filter(([key]) => key !== slug)
          .map(([key, item]) => (
            <Link key={key} href={withLocale(locale, localGPPath(key))}>
              {item.name} {item.postcode}
            </Link>
          ))}
      </nav>
      <FeeLinks locale={locale} areas={false} />
    </div>
  );
}
