import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORY_META, DATASET_STATS, STATE_META, getClinicsForSuburb } from "@/lib/clinics";
import { CATEGORY_ZH, localizeStateName, withLocale, type Locale } from "@/lib/i18n";
import { ClinicCard } from "@/components/ClinicCard";
import { ClinicMap } from "@/components/ClinicMap";

export function SuburbCategoryView({
  stateSlug,
  suburbSlug,
  categorySlug,
  locale,
}: {
  stateSlug: string;
  suburbSlug: string;
  categorySlug: string;
  locale: Locale;
}) {
  const isZh = locale === "zh";
  const stateMeta = STATE_META[stateSlug.toLowerCase()];
  const catMeta = CATEGORY_META[categorySlug];
  if (!stateMeta || !catMeta) notFound();

  const { exact, nearby, suburb: sub } = getClinicsForSuburb(stateSlug, suburbSlug, catMeta.key, 15);
  if (!sub) notFound();

  const combined = [...exact, ...nearby];
  const stateDisplay = localizeStateName(stateMeta.code, stateMeta.name, locale);
  const catLabel = isZh ? CATEGORY_ZH[categorySlug]?.label || catMeta.label : catMeta.label;
  const catShort = isZh ? CATEGORY_ZH[categorySlug]?.shortLabel || catMeta.shortLabel : catMeta.shortLabel;
  const catDesc = isZh ? CATEGORY_ZH[categorySlug]?.description || catMeta.description : catMeta.description;

  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <nav aria-label={isZh ? "面包屑导航" : "Breadcrumb"} className="text-xs font-medium text-slate-500">
        <Link href={withLocale(locale, "/")} className="hover:text-emerald-700 hover:underline">
          {isZh ? "首页" : "Home"}
        </Link>{" "}
        /{" "}
        <Link
          href={withLocale(locale, `/${stateMeta.slug}`)}
          className="hover:text-emerald-700 hover:underline"
        >
          {stateDisplay}
        </Link>{" "}
        /{" "}
        <Link
          href={withLocale(locale, `/${sub.stateSlug}/${sub.suburbSlug}`)}
          className="hover:text-emerald-700 hover:underline"
        >
          {sub.suburb} {sub.postcode}
        </Link>{" "}
        / <span className="text-slate-800">{catShort}</span>
      </nav>

      <header className="rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200 sm:p-8">
        <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
          {isZh
            ? `联邦卫生部官方数据 · 同步于 ${DATASET_STATS.dataDate}`
            : `Official Dept of Health Data · Synced ${DATASET_STATS.dataDate}`}
        </span>
        <h1 className="hero-title mt-3 font-extrabold text-slate-900">
          {isZh
            ? `${sub.suburb} ${sub.state} ${sub.postcode} — ${catLabel}`
            : `${catLabel} in ${sub.suburb} ${sub.state} ${sub.postcode}`}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">{catDesc}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={withLocale(locale, `/${sub.stateSlug}/${sub.suburbSlug}`)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            {isZh ? `← 返回 ${sub.suburb} 全部诊所` : `← All clinics in ${sub.suburb}`}
          </Link>
        </div>
        <Link
          href={withLocale(locale, "/open-data")}
          className="mt-2 inline-flex min-h-12 items-center text-sm font-semibold text-emerald-700 hover:underline"
        >
          {isZh ? "诊所信息来自哪里？ →" : "How we source these listings →"}
        </Link>
      </header>

      {combined.length > 0 && (
        <ClinicMap
          clinics={combined}
          centerLat={sub.lat}
          centerLng={sub.lng}
          heightClass="h-[340px]"
          locale={locale}
        />
      )}

      <section>
        <h2 className="section-title font-bold text-slate-900">
          {isZh
            ? `${sub.suburb} ${sub.postcode} 本区（${exact.length} 家）`
            : `In ${sub.suburb} ${sub.postcode} (${exact.length})`}
        </h2>
        {exact.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            {isZh
              ? `邮编 ${sub.postcode} 本区内暂无注册的${catShort}，请查看下方 15 公里内最近的官方核验机构。`
              : `No ${catLabel.toLowerCase()} are registered directly inside postcode ${sub.postcode}. See the closest verified options within 15 km below.`}
          </p>
        ) : (
          <div className="mt-4 grid gap-3.5">
            {exact.map((c) => (
              <ClinicCard key={c.id} clinic={c} locale={locale} />
            ))}
          </div>
        )}
      </section>

      {nearby.length > 0 && (
        <section>
          <h2 className="section-title font-bold text-slate-900">
            {isZh
              ? `15 公里内最近的 ${catShort}（${nearby.length} 家）`
              : `Closest ${catLabel} Within 15 km (${nearby.length})`}
          </h2>
          <div className="mt-4 grid gap-3.5">
            {nearby.map((c) => (
              <ClinicCard key={c.id} clinic={c} locale={locale} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
