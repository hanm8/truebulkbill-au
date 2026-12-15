import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORY_META, DATASET_STATS, STATE_META, getClinicsForSuburb } from "@/lib/clinics";
import { CATEGORY_ZH, SITE_URL, localizeStateName, withLocale, type Locale } from "@/lib/i18n";
import { ClinicCard } from "@/components/ClinicCard";
import { ClinicMap } from "@/components/ClinicMap";
import { ShareSuburbCard } from "@/components/ShareSuburbCard";

export function SuburbView({
  stateSlug,
  suburbSlug,
  locale,
}: {
  stateSlug: string;
  suburbSlug: string;
  locale: Locale;
}) {
  const isZh = locale === "zh";
  const stateMeta = STATE_META[stateSlug.toLowerCase()];
  if (!stateMeta) notFound();

  const { exact, nearby, suburb: sub } = getClinicsForSuburb(stateSlug, suburbSlug);
  if (!sub) notFound();

  const combined = [...exact, ...nearby];
  const stateDisplay = localizeStateName(stateMeta.code, stateMeta.name, locale);
  const homeUrl = `${SITE_URL}${withLocale(locale, "/")}`;
  const stateUrl = `${SITE_URL}${withLocale(locale, `/${stateMeta.slug}`)}`;
  const subUrl = `${SITE_URL}${withLocale(locale, `/${sub.stateSlug}/${sub.suburbSlug}`)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: isZh ? "首页" : "Home", item: homeUrl },
          { "@type": "ListItem", position: 2, name: stateDisplay, item: stateUrl },
          { "@type": "ListItem", position: 3, name: `${sub.suburb} ${sub.postcode}`, item: subUrl },
        ],
      },
      {
        "@type": "ItemList",
        name: isZh
          ? `${sub.suburb} ${sub.state} ${sub.postcode} Bulk Billing 免费 GP 与诊所`
          : `Bulk Billing Clinics in ${sub.suburb} ${sub.state} ${sub.postcode}`,
        numberOfItems: exact.length,
        itemListElement: exact.slice(0, 15).map((c, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "MedicalClinic",
            name: c.name,
            address: c.address,
            telephone: c.phone || undefined,
            url: c.website || undefined,
          },
        })),
      },
    ],
  };

  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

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
        <span className="text-slate-800">
          {sub.suburb} {sub.postcode}
        </span>
      </nav>

      <header className="rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
              {sub.suburb} {sub.state} {sub.postcode} ·{" "}
              {isZh
                ? `公开数据同步于 ${DATASET_STATS.dataDate}`
                : `Public Dept of Health Data (${DATASET_STATS.dataDate})`}
            </span>
            <h1 className="hero-title mt-3 font-extrabold text-slate-900">
              {isZh
                ? `${sub.suburb} ${sub.state} ${sub.postcode} Bulk Billing 免费 GP 与诊所清单`
                : `Bulk Billing GPs & Clinics in ${sub.suburb} ${sub.state} ${sub.postcode}`}
            </h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
              {isZh ? (
                <>
                  本区 <strong>{sub.suburb}</strong> 收录 <strong>{exact.length}</strong> 家公开名录 Medicare
                  诊所（含 {sub.gpCount} 家 100% 免费 GP、{sub.uccCount} 家免费急诊 UCC、
                  {sub.mriCount + sub.petCount} 家认证 MRI/PET），外加周边 10 公里内{" "}
                  <strong>{nearby.length}</strong> 家诊所。
                </>
              ) : (
                <>
                  Found <strong>{exact.length}</strong> listed Medicare clinics right inside{" "}
                  <strong>{sub.suburb}</strong> ({sub.gpCount} 100% Bulk Billing GPs, {sub.uccCount} Medicare
                  Urgent Care, {sub.mriCount + sub.petCount} Medicare MRI/PET) plus{" "}
                  <strong>{nearby.length}</strong> nearby clinics within 10 km.
                </>
              )}
            </p>
          </div>
          <ShareSuburbCard
            suburb={sub}
            clinics={combined}
            dataDate={DATASET_STATS.dataDate}
            locale={locale}
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {Object.values(CATEGORY_META)
            .slice(0, 4)
            .map((cat) => (
              <Link
                key={cat.slug}
                href={withLocale(locale, `/${sub.stateSlug}/${sub.suburbSlug}/${cat.slug}`)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-900"
              >
                {sub.suburb} {isZh ? CATEGORY_ZH[cat.slug]?.shortLabel || cat.shortLabel : cat.shortLabel} →
              </Link>
            ))}
        </div>
        <Link
          href={withLocale(locale, "/open-data")}
          className="mt-2 inline-flex min-h-12 items-center text-sm font-semibold text-emerald-700 hover:underline"
        >
          {isZh ? "诊所信息来自哪里？ →" : "How we source these listings →"}
        </Link>
      </header>

      <ClinicMap
        clinics={combined}
        centerLat={sub.lat}
        centerLng={sub.lng}
        heightClass="h-[380px]"
        locale={locale}
      />

      <section>
        <h2 className="section-title font-bold text-slate-900">
          {isZh
            ? `${sub.suburb} ${sub.postcode} 本区核验诊所（${exact.length} 家）`
            : `Verified Clinics in ${sub.suburb} ${sub.postcode} (${exact.length})`}
        </h2>
        <div className="mt-4 grid gap-3.5">
          {exact.map((c) => (
            <ClinicCard key={c.id} clinic={c} locale={locale} />
          ))}
        </div>
      </section>

      {nearby.length > 0 && (
        <section>
          <h2 className="section-title font-bold text-slate-900">
            {isZh
              ? `${sub.suburb} 周边 10 公里内 Bulk Billing 诊所（${nearby.length} 家）`
              : `Nearby Bulk Billing Clinics Within 10 km of ${sub.suburb} (${nearby.length})`}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isZh
              ? `按距离 ${sub.suburb}（${sub.postcode}）直线公里数由近到远排序。`
              : `Sorted by straight-line GPS distance from ${sub.suburb} (${sub.postcode}).`}
          </p>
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
