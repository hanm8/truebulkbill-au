import Link from "next/link";
import type { ReactNode } from "react";
import { DATASET_STATS, type Clinic } from "@/lib/clinics";
import { localizeStateName, withLocale, type Locale } from "@/lib/i18n";
import { CITY_META, CITY_RADIUS_KM, CITY_SLUGS, HUB_PAGES, cityPath, type HubPage } from "@/lib/cities";
import { fmt, getCityData, type StateGroup } from "@/lib/seo-data";
import type { Crumb, Faq } from "@/lib/jsonld";

/** Shared server-rendered building blocks for the SEO landing pages (city hubs, care hubs, guide). */

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export function Crumbs({ locale, trail }: { locale: Locale; trail: Crumb[] }) {
  const isZh = locale === "zh";
  return (
    <nav aria-label={isZh ? "面包屑导航" : "Breadcrumb"} className="text-xs font-medium text-slate-500">
      <Link href={withLocale(locale, "/")} className="hover:text-emerald-700 hover:underline">
        {isZh ? "首页" : "Home"}
      </Link>
      {trail.map((crumb, idx) => (
        <span key={crumb.path}>
          {" / "}
          {idx === trail.length - 1 ? (
            <span className="text-slate-800" aria-current="page">
              {crumb.name}
            </span>
          ) : (
            <Link href={withLocale(locale, crumb.path)} className="hover:text-emerald-700 hover:underline">
              {crumb.name}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

export function HubHeader({
  locale,
  pill,
  title,
  image,
  imageAlt,
  children,
}: {
  locale: Locale;
  pill?: string;
  title: string;
  image: string;
  imageAlt: string;
  children: ReactNode;
}) {
  const isZh = locale === "zh";
  const defaultPill = isZh
    ? "数据源自澳洲卫生部公开名录（" + DATASET_STATS.dataDate + "）"
    : "Sourced from Dept of Health Public Data (" + DATASET_STATS.dataDate + ")";
  return (
    <header className="grid items-center gap-6 rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200 sm:p-8 lg:grid-cols-[1.35fr_0.85fr]">
      <div>
        <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
          {pill || defaultPill}
        </span>
        <h1 className="hero-title mt-3 font-extrabold text-slate-900">{title}</h1>
        {children}
        <Link
          href={withLocale(locale, "/open-data")}
          className="mt-2 inline-flex min-h-12 items-center text-sm font-semibold text-emerald-700 hover:underline"
        >
          {isZh ? "诊所信息来自哪里？ →" : "How we source these listings →"}
        </Link>
      </div>
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 lg:block">
        <img src={image} alt={imageAlt} width={1200} height={900} className="aspect-[4/3] w-full object-cover" />
      </div>
    </header>
  );
}

export interface StatTile {
  value: number;
  label: string;
  tone?: "emerald" | "sky" | "violet" | "slate";
}

const TILE_TONES: Record<NonNullable<StatTile["tone"]>, [string, string, string]> = {
  emerald: ["bg-emerald-50", "text-emerald-900", "text-emerald-800"],
  sky: ["bg-sky-50", "text-sky-900", "text-sky-800"],
  violet: ["bg-violet-50", "text-violet-900", "text-violet-800"],
  slate: ["bg-slate-100", "text-slate-900", "text-slate-700"],
};

/** Stat tiles. Tiles whose value is zero are dropped so pages never advertise an empty category. */
export function StatTiles({ tiles }: { tiles: StatTile[] }) {
  const shown = tiles.filter((t) => t.value > 0);
  if (shown.length === 0) return null;
  return (
    <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-xl sm:grid-cols-3">
      {shown.map((t) => {
        const [bg, strong, soft] = TILE_TONES[t.tone || "emerald"];
        return (
          <div key={t.label} className={"rounded-2xl p-3.5 " + bg}>
            <div className={"text-2xl font-extrabold " + strong}>{fmt(t.value)}</div>
            <div className={"text-xs font-medium " + soft}>{t.label}</div>
          </div>
        );
      })}
    </div>
  );
}

export function weekendLabel(c: Clinic, locale: Locale): string | null {
  const isZh = locale === "zh";
  if (c.open7Days) return isZh ? "7 天营业" : "Open 7 days";
  if (c.openSaturday && c.openSunday) return isZh ? "周六及周日" : "Sat & Sun";
  if (c.openSaturday) return isZh ? "周六营业" : "Saturday";
  if (c.openSunday) return isZh ? "周日营业" : "Sunday";
  if (c.openWeekends) return isZh ? "周末营业" : "Weekends";
  return null;
}

export function chineseLabel(c: Clinic, locale: Locale): string | null {
  if (!c.speaksChinese) return null;
  const isZh = locale === "zh";
  const langs = (c.languages || []).filter((l) => l === "Mandarin" || l === "Cantonese");
  if (langs.length === 0) return isZh ? "中文服务" : "Chinese";
  return langs
    .map((l) => (isZh ? (l === "Mandarin" ? "国语" : "粤语") : l))
    .join(isZh ? " / " : " & ");
}

const CHIP = "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold";
const ACTION =
  "inline-flex min-h-11 items-center rounded-full border border-emerald-200 bg-white px-3.5 text-xs font-bold text-emerald-800 transition hover:border-emerald-500 hover:bg-emerald-50";

export type RowVariant = "mri" | "ucc" | "weekend" | "chinese";

/**
 * Compact, server-rendered clinic rows for long national lists.
 * (Full ClinicCards for hundreds of clinics would make these pages several MB.)
 */
export function ClinicRows({
  clinics,
  locale,
  variant,
}: {
  clinics: Clinic[];
  locale: Locale;
  variant: RowVariant;
}) {
  const isZh = locale === "zh";
  return (
    <ul className="divide-y divide-slate-100 border-t border-slate-100">
      {clinics.map((c) => {
        const hours = variant === "weekend" || variant === "chinese" ? weekendLabel(c, locale) : null;
        const lang = variant === "chinese" ? chineseLabel(c, locale) : null;
        const tel = c.phone ? "tel:" + c.phone.replace(/[^+\d]/g, "") : null;
        return (
          <li key={c.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <Link
                prefetch={false}
                href={withLocale(locale, "/clinic/" + c.slug)}
                className="text-sm font-bold text-slate-900 hover:text-emerald-800 hover:underline"
              >
                {c.name}
              </Link>
              <div className="mt-0.5 text-xs text-slate-500">
                {c.address}
                {variant === "ucc" && c.practice ? " · " + c.practice : ""}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {lang && <span className={CHIP + " bg-emerald-50 text-emerald-900"}>{lang}</span>}
                {hours && <span className={CHIP + " bg-sky-50 text-sky-900"}>{hours}</span>}
                {variant === "weekend" && c.category === "urgent-care" && (
                  <span className={CHIP + " bg-slate-100 text-slate-700"}>
                    {isZh ? "Medicare 紧急护理 (UCC)" : "Medicare Urgent Care"}
                  </span>
                )}
                {variant === "mri" && c.lspn && (
                  <span className={CHIP + " bg-violet-50 text-violet-900"}>LSPN {c.lspn}</span>
                )}
                {variant === "mri" && (
                  <span className={CHIP + " bg-slate-100 text-slate-700"}>
                    {isZh ? "请先确认自付费用" : "Confirm gap before booking"}
                  </span>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {c.bookingUrl ? (
                <a href={c.bookingUrl} target="_blank" rel="noreferrer nofollow" className={ACTION}>
                  {c.bookingProvider
                    ? isZh
                      ? c.bookingProvider + " 在线预约"
                      : "Book via " + c.bookingProvider
                    : isZh
                      ? "在线预约"
                      : "Book online"}
                </a>
              ) : tel ? (
                <a href={tel} className={ACTION}>
                  {c.phone}
                </a>
              ) : c.website ? (
                <a href={c.website} target="_blank" rel="noreferrer nofollow" className={ACTION}>
                  {isZh ? "诊所网站" : "Clinic website"}
                </a>
              ) : (
                <Link prefetch={false} href={withLocale(locale, "/clinic/" + c.slug)} className={ACTION}>
                  {isZh ? "查看详情" : "View details"}
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Jump links + one collapsible section per state/territory. The largest state is open by default. */
export function StateGroups({
  groups,
  locale,
  variant,
  unitEn,
  unitZh,
  sort,
}: {
  groups: StateGroup[];
  locale: Locale;
  variant: RowVariant;
  unitEn: string;
  unitZh: string;
  sort?: (list: Clinic[]) => Clinic[];
}) {
  const isZh = locale === "zh";
  return (
    <div>
      <nav
        aria-label={isZh ? "按州或领地跳转" : "Jump to a state or territory"}
        className="flex flex-wrap gap-2"
      >
        {groups.map((g) => (
          <a
            key={g.slug}
            href={"#" + g.slug}
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-slate-800 transition hover:border-emerald-400 hover:bg-emerald-50/50"
          >
            {g.code}
            <span className="ml-1.5 font-semibold text-emerald-700">{fmt(g.clinics.length)}</span>
          </a>
        ))}
      </nav>
      <div className="mt-4 grid gap-3">
        {groups.map((g, idx) => {
          const stateName = localizeStateName(g.code, g.name, locale);
          const list = sort ? sort(g.clinics) : g.clinics;
          return (
            <details
              key={g.slug}
              id={g.slug}
              open={idx === 0}
              className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
            >
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                <span className="text-base font-bold text-slate-900">
                  {stateName}
                  {!stateName.includes("(" + g.code + ")") && <span className="text-slate-400"> ({g.code})</span>}
                </span>
                <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                  {isZh ? fmt(g.clinics.length) + " " + unitZh : fmt(g.clinics.length) + " " + unitEn}
                </span>
              </summary>
              <ClinicRows clinics={list} locale={locale} variant={variant} />
              <div className="border-t border-slate-100 px-4 py-3 sm:px-5">
                <Link
                  href={withLocale(locale, "/" + g.slug)}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  {isZh ? "浏览 " + stateName + " 全部城区 →" : "Browse every " + g.name + " suburb →"}
                </Link>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

export function FaqSection({ locale, faqs }: { locale: Locale; faqs: Faq[] }) {
  const isZh = locale === "zh";
  return (
    <section aria-labelledby="faq-heading">
      <h2 id="faq-heading" className="section-title font-bold text-slate-900">
        {isZh ? "常见问题" : "Frequently asked questions"}
      </h2>
      <div className="mt-4 grid gap-3">
        {faqs.map((f) => (
          <div key={f.q} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900">{f.q}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{f.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The non-government disclaimer. Rendered on every SEO landing page. */
export function IndependentNote({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";
  return (
    <aside className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-xs leading-relaxed text-slate-600">
      {isZh ? (
        <>
          <strong className="text-slate-800">TrueBulkBill AU 是独立的免费诊所名录</strong>
          ，数据来自澳洲联邦卫生部与 Healthdirect 的公开数据集（同步日期 {DATASET_STATS.dataDate}
          ）。本站不是政府网站，也不构成医疗建议。就诊前请向诊所确认费用与 Medicare 资格。如遇危及生命的紧急情况，请立即拨打{" "}
          <strong>000</strong>。{" "}
        </>
      ) : (
        <>
          <strong className="text-slate-800">TrueBulkBill AU is an independent free directory</strong>, sourced
          from public Australian Department of Health &amp; Healthdirect datasets (synced {DATASET_STATS.dataDate}
          ). It is not a government website and not medical advice. Always confirm fees and Medicare eligibility
          with the clinic before you go. In a life-threatening emergency, call <strong>000</strong>.{" "}
        </>
      )}
      <Link href={withLocale(locale, "/open-data")} className="font-semibold text-emerald-700 hover:underline">
        {isZh ? "查看数据来源 →" : "See our data sources →"}
      </Link>
    </aside>
  );
}

export function hubLabel(hub: HubPage, locale: Locale): string {
  return locale === "zh" ? hub.zh : hub.en;
}

/**
 * "Browse by major city" + "Guides & care hubs" internal links.
 * Rendered on the homepage and on every SEO page so each new URL is one click from "/" and "/zh".
 */
export function ExploreLinks({
  locale,
  skipCity,
  skipHub,
}: {
  locale: Locale;
  skipCity?: string;
  skipHub?: HubPage["key"];
}) {
  const isZh = locale === "zh";
  const hubs = HUB_PAGES.filter((h) => h.key !== skipHub);
  const cities = CITY_SLUGS.filter((slug) => slug !== skipCity);
  return (
    <section aria-labelledby="explore-heading" className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div id="major-cities" className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 id="explore-heading" className="text-lg font-bold text-slate-900">
          {isZh ? "按首府城市浏览" : "Browse by major city"}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {isZh
            ? "统计范围：各城市 CBD 周边 " + CITY_RADIUS_KM + " 公里内的诊所。"
            : "Counts cover clinics within " + CITY_RADIUS_KM + " km of each CBD."}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {cities.map((slug) => {
            const city = CITY_META[slug];
            const data = getCityData(slug);
            const total = data ? data.counts.total : 0;
            return (
              <Link
                key={slug}
                href={withLocale(locale, cityPath(slug))}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs transition hover:border-emerald-400 hover:bg-emerald-50/50"
              >
                <div className="font-bold text-slate-900">
                  {isZh ? city.nameZh : city.name}{" "}
                  <span className="font-semibold text-emerald-700">{city.stateCode}</span>
                </div>
                <div className="mt-0.5 text-slate-500">
                  {isZh ? fmt(total) + " 家诊所" : fmt(total) + (total === 1 ? " clinic" : " clinics")}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
      <div id="guides-hubs" className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">{isZh ? "指南与专题" : "Guides & care hubs"}</h2>
        <ul className="mt-3 grid gap-1">
          {hubs.map((hub) => (
            <li key={hub.key}>
              <Link
                href={withLocale(locale, hub.path)}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold text-slate-800 transition hover:bg-emerald-50 hover:text-emerald-800"
              >
                <span>{hubLabel(hub, locale)}</span>
                <span aria-hidden="true" className="text-emerald-700">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
