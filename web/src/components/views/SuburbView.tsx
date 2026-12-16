import Link from "next/link";
import { suburbHeading } from "@/lib/directory-metadata";
import { notFound } from "next/navigation";
import { hasLocality, CATEGORY_META, DATASET_STATS, STATE_META, getClinicsForSuburb, gpAreaResults } from "@/lib/clinics";
import { CATEGORY_ZH, SITE_URL, localizeStateName, withLocale, type Locale } from "@/lib/i18n";
import { DirectoryClinicCard } from "@/components/DirectoryClinicCard";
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
  if (!sub || !hasLocality(sub)) notFound();

  const showGP = sub.gpCount > 0 ||
    gpAreaResults([sub.suburb, sub.state, sub.postcode].join(" ")).result.total > 0;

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
      ...(exact.length ? [{
        "@type": "ItemList",
        name: suburbHeading(sub, locale) + " " + sub.state + " " + sub.postcode,
        numberOfItems: exact.length,
        itemListElement: exact.map((c, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "MedicalClinic",
            name: c.name,
            address: c.address,
            telephone: c.phone || undefined,
            url: SITE_URL + withLocale(locale, "/clinic/" + c.slug),
          },
        })),
      }] : []),
    ],
  };

  return (
    <div className="local-directory space-y-4 sm:space-y-6" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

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

      <header className="local-heading">
        <p>{sub.state} {sub.postcode} · {isZh ? "更新于 " : "Updated "}{DATASET_STATS.dataDate}</p>
        <h1 className="hero-title">
          {suburbHeading(sub, locale)}
        </h1>
        <div className="local-types" aria-label={isZh ? "按服务类型查找" : "Filter by type of care"}>
          {Object.values(CATEGORY_META).map(cat => {
            const count = exact.filter(c => c.category === cat.key).length;
            if (cat.key === "gp") {
              if (!showGP) return null;
              return (
                <Link key={cat.slug} href={withLocale(locale, "/" + sub.stateSlug + "/" + sub.suburbSlug + "/" + cat.slug)}>
                  {isZh ? "查找最近的 GP →" : "Find nearest GPs →"}
                </Link>
              );
            }
            if (!count) return null;
            const short = cat.key === "mri-imaging" ? "MRI" :
              cat.key === "pet-imaging" ? "PET" : cat.key === "urgent-care" ?
                (isZh ? "紧急护理" : "Urgent care") :
                (isZh ? CATEGORY_ZH[cat.slug]?.shortLabel || cat.shortLabel : cat.shortLabel);
            return (
              <Link key={cat.slug} href={withLocale(locale, `/${sub.stateSlug}/${sub.suburbSlug}/${cat.slug}`)}>
                {short} <strong>{count}</strong>
              </Link>
            );
          })}
        </div>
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
            ? `本区诊所（${exact.length} 家）`
            : `In ${sub.suburb} (${exact.length})`}
        </h2>
        <div className="mt-4 grid gap-3.5">
          {exact.map((c) => (
            <DirectoryClinicCard key={c.id} clinic={c} locale={locale} />
          ))}
        </div>
      </section>

      <ShareSuburbCard suburb={sub} clinics={combined} dataDate={DATASET_STATS.dataDate} locale={locale} />

      {nearby.length > 0 && (
        <section>
          <h2 className="section-title font-bold text-slate-900">
            {isZh
              ? `${sub.suburb} 周边 10 公里内诊所（${nearby.length} 家）`
              : `Nearby Clinics Within 10 km of ${sub.suburb} (${nearby.length})`}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isZh
              ? `按距离 ${sub.suburb}（${sub.postcode}）直线公里数由近到远排序。`
              : `Straight-line distance from the centre of ${sub.suburb} (${sub.postcode}).`}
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
