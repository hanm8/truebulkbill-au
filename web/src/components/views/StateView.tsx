import { breadcrumbLd, ldGraph } from "@/lib/jsonld";
import { JsonLd } from "@/components/seo/SeoParts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ALL_CLINICS, DATASET_STATS, STATE_META, getSuburbsByState } from "@/lib/clinics";
import { localizeStateCapital, localizeStateName, withLocale, type Locale } from "@/lib/i18n";
import { DirectoryClinicCard } from "@/components/DirectoryClinicCard";

export function StateView({ stateSlug, locale }: { stateSlug: string; locale: Locale }) {
  const isZh = locale === "zh";
  const meta = STATE_META[stateSlug.toLowerCase()];
  if (!meta) notFound();

  const suburbs = getSuburbsByState(meta.slug);
  const stateClinics = ALL_CLINICS.filter((c) => c.state === meta.code);
  const gpCount = stateClinics.filter((c) => c.category === "gp").length;
  const uccCount = stateClinics.filter((c) => c.category === "urgent-care").length;
  const mriCount = stateClinics.filter((c) => c.category === "mri-imaging").length;
  const stateDisplay = localizeStateName(meta.code, meta.name, locale);
  const capDisplay = localizeStateCapital(meta.code, meta.capital, locale);

  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <JsonLd data={ldGraph(breadcrumbLd(locale, [{ name: stateDisplay, path: "/" + meta.slug }]))} />
      <nav aria-label={isZh ? "面包屑导航" : "Breadcrumb"} className="text-xs font-medium text-slate-500">
        <Link href={withLocale(locale, "/")} className="hover:text-emerald-700 hover:underline">
          {isZh ? "首页" : "Home"}
        </Link>{" "}
        / <span className="text-slate-800">{stateDisplay}</span>
      </nav>

      <header className="grid items-center gap-6 rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200 sm:p-8 lg:grid-cols-[1.35fr_0.85fr]">
        <div>
        <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
          {meta.code} ·{" "}
          {isZh
            ? `诊所名录（${DATASET_STATS.dataDate}）`
            : `Clinic directory (${DATASET_STATS.dataDate})`}
        </span>
        <h1 className="hero-title mt-3 font-extrabold text-slate-900">
          {isZh
            ? `${stateDisplay}（${capDisplay}及周边）GP 与诊所收费信息`
            : `GPs and clinics in ${meta.name}`}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
          {isZh ? (
            <>
              共收录 {stateDisplay} <strong>{suburbs.length.toLocaleString()}</strong> 个城区的{" "}
              <strong>{stateClinics.length.toLocaleString()}</strong> 家诊所（含{" "}
              {gpCount.toLocaleString()} 家 GP 诊所、{uccCount} 家联邦免费急诊 UCC、{mriCount} 家
              Medicare 认证 MRI）。预约 GP 前请确认自付费用。
            </>
          ) : (
            <>
              Showing <strong>{stateClinics.length.toLocaleString()}</strong> listed clinics across{" "}
              <strong>{suburbs.length.toLocaleString()}</strong> {meta.name} suburbs (
              {gpCount.toLocaleString()} GP clinics, {uccCount} Federal Medicare Urgent Care
              Clinics, and {mriCount} Medicare-eligible MRI units). Confirm GP fees before booking.
            </>
          )}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 sm:max-w-lg">
          <div className="rounded-2xl bg-emerald-50 p-3.5">
            <div className="text-2xl font-extrabold text-emerald-900">{gpCount.toLocaleString()}</div>
            <div className="text-xs font-medium text-emerald-800">
              {isZh ? "GP 诊所" : "Listed GPs"}
            </div>
          </div>
          <div className="rounded-2xl bg-sky-50 p-3.5">
            <div className="text-2xl font-extrabold text-sky-900">{uccCount}</div>
            <div className="text-xs font-medium text-sky-800">{isZh ? "免费急诊 UCC" : "Urgent Care"}</div>
          </div>
          <div className="rounded-2xl bg-violet-50 p-3.5">
            <div className="text-2xl font-extrabold text-violet-900">{mriCount}</div>
            <div className="text-xs font-medium text-violet-800">Medicare MRI</div>
          </div>
        </div>
        </div>

        <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 lg:block">
          <img
            src="/images/community-australia.jpg"
            alt={isZh ? `${stateDisplay} 社区家庭诊所街景` : `Australian neighbourhood clinic in ${meta.name}`}
            width={1200}
            height={900}
            className="aspect-[4/3] w-full object-cover"
          />
        </div>
      </header>

      <section>
        <h2 className="section-title font-bold text-slate-900">
          {isZh
            ? `浏览 ${stateDisplay} 全部 ${suburbs.length.toLocaleString()} 个城区`
            : `Browse All ${suburbs.length.toLocaleString()} ${meta.name} Suburbs`}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {suburbs.map((sub) => (
            <Link
              key={sub.suburbSlug}
              href={withLocale(locale, `/${meta.slug}/${sub.suburbSlug}`)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs transition hover:border-emerald-400 hover:bg-emerald-50/50"
            >
              <div className="font-bold text-slate-900">{sub.suburb}</div>
              <div className="mt-0.5 text-slate-500">
                {sub.postcode} ·{" "}
                {isZh
                  ? `${sub.totalClinics} 家诊所`
                  : `${sub.totalClinics} ${sub.totalClinics === 1 ? "clinic" : "clinics"}`}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="section-title font-bold text-slate-900">
          {isZh
            ? `${stateDisplay} 精选诊所`
            : `Featured Clinics in ${meta.name}`}
        </h2>
        <div className="mt-4 grid gap-3.5">
          {stateClinics
            .slice(0, 20)
            .map((c) => (
              <DirectoryClinicCard key={c.id} clinic={c} locale={locale} />
            ))}
        </div>
      </section>
    </div>
  );
}
