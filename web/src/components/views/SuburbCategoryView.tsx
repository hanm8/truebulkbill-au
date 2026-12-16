import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocality, CATEGORY_META, DATASET_STATS, STATE_META, getClinicsForSuburb } from "@/lib/clinics";
import { CATEGORY_ZH, localizeStateName, withLocale, type Locale } from "@/lib/i18n";
import { DirectoryClinicCard } from "@/components/DirectoryClinicCard";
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
  if (!sub || !hasLocality(sub)) notFound();

  const combined = [...exact, ...nearby];
  const stateDisplay = localizeStateName(stateMeta.code, stateMeta.name, locale);
  const catLabel = catMeta.key === "gp" ? (isZh ? "GP 诊所与收费信息" : "GP clinics") : isZh ? CATEGORY_ZH[categorySlug]?.label || catMeta.label : catMeta.label;
  const catShort = catMeta.key === "gp" ? "GP" : isZh ? CATEGORY_ZH[categorySlug]?.shortLabel || catMeta.shortLabel : catMeta.shortLabel;
  const catDesc = catMeta.key === "gp" ? (isZh ? "收费因医生和服务而异，预约前请向诊所确认自付费用及 Medicare 资格。" : "Fees vary by doctor and service. Confirm out-of-pocket costs and Medicare eligibility before booking.") : isZh ? CATEGORY_ZH[categorySlug]?.description || catMeta.description : catMeta.description;

  return (
    <div className="local-directory space-y-4 sm:space-y-6" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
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

      <header className="local-heading">
        <p>{sub.state} {sub.postcode} · {isZh ? "更新于 " : "Updated "}{DATASET_STATS.dataDate}</p>
        <h1 className="hero-title">
          {isZh ? `${sub.suburb} ${catLabel}` : `${catLabel} in ${sub.suburb}`}
        </h1>
        <div className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700">{catDesc}</div>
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
            {nearby.length
              ? (isZh ? `${sub.suburb} 暂无此类诊所。可查看下方 15 公里内的机构。`
                : `None listed in ${sub.suburb}. Nearby options within 15 km are below.`)
              : (isZh ? "本区及周边 15 公里内暂无此类诊所。" : "None listed here or within 15 km. ")}
            <Link className="font-bold text-emerald-800 underline" href={withLocale(locale, `/${sub.stateSlug}/${sub.suburbSlug}`)}>
              {isZh ? `查看 ${sub.suburb} 所有诊所` : `All clinics in ${sub.suburb}`}
            </Link>
          </p>
        ) : (
          <div className="mt-4 grid gap-3.5">
            {exact.map((c) => (
              <DirectoryClinicCard key={c.id} clinic={c} locale={locale} />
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
          <p className="mt-1 text-sm text-slate-600">
            {isZh ? `到 ${sub.suburb} 中心的直线距离` : `Straight-line distance from the centre of ${sub.suburb}.`}
          </p>
          <div className="mt-4 grid gap-3.5">
            {nearby.map((c) => (
              <DirectoryClinicCard key={c.id} clinic={c} locale={locale} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
