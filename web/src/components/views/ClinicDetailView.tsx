import Link from "next/link";
import { notFound } from "next/navigation";
import {
  MapPin,
  Phone,
  ExternalLink,
  Info,
  Navigation,
  ArrowLeft,
  CalendarCheck,
  Languages,
  Clock,
} from "lucide-react";
import { ALL_CLINICS, hasClinicAddress, STATE_META, getClinicBySlug, haversineKm } from "@/lib/clinics";
import {
  localizeBillingNote,
  localizeCategoryLabel,
  localizeClinicBadge,
  localizeStateName,
  withLocale,
  type Locale,
} from "@/lib/i18n";
import { ClinicMap } from "@/components/ClinicMap";
import { ClinicCard } from "@/components/ClinicCard";
import { billingGroup } from "@/lib/gp-fees";
import { GPVisitRules } from "@/components/GPVisitRules";
import { ClinicConfirmation } from "@/components/ClinicConfirmation";

export function ClinicDetailView({ slug, locale }: { slug: string; locale: Locale }) {
  const isZh = locale === "zh";
  const clinic = getClinicBySlug(slug);
  if (!clinic) notFound();

  const stateMeta = STATE_META[clinic.state.toLowerCase()];
  const stateDisplay = stateMeta ? localizeStateName(stateMeta.code, stateMeta.name, locale) : clinic.state;

  if (!hasClinicAddress(clinic)) {
    return (
      <section className="local-directory space-y-4" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
        <h1 className="hero-title">{clinic.name}</h1>
        <p>{isZh ? "地址尚未确认，出发前请先核实地点。" : "The address is unconfirmed. Check the location before travelling."}</p>
        <p><a className="font-semibold text-emerald-800 underline" href={clinic.sourceUrl}>
          {isZh ? "查看信息来源" : "Check the source listing"}
        </a></p>
        {stateMeta && (
          <Link className="font-semibold text-emerald-800 underline" href={withLocale(locale, "/" + stateMeta.slug)}>
            {isZh ? "查看" + stateDisplay + "的诊所" : "Browse clinics in " + stateDisplay}
          </Link>
        )}
      </section>
    );
  }

  const gp = clinic.category === "gp";
  const callFirst = gp && billingGroup(clinic.gpEvidence) === "review" && !!clinic.phone;
  const nearby = ALL_CLINICS.filter((c) => c.id !== clinic.id && (gp ? c.category === "gp" : c.state === clinic.state))
    .map((c) => ({
      ...c,
      distanceKm: haversineKm(clinic.lat, clinic.lng, c.lat, c.lng),
    }))
    .filter((c) => c.distanceKm <= 10)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 6);

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${clinic.name} ${clinic.address}`,
  )}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "MedicalClinic",
    name: clinic.name,
    address: {
      "@type": "PostalAddress",
      streetAddress: clinic.address,
      addressLocality: clinic.suburb,
      addressRegion: clinic.state,
      postalCode: clinic.postcode,
      addressCountry: "AU",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: clinic.lat,
      longitude: clinic.lng,
    },
    telephone: clinic.phone || undefined,
    url: clinic.website || undefined,
  };

  return (
    <div className="local-directory space-y-4 sm:space-y-6" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav aria-label={isZh ? "面包屑导航" : "Breadcrumb"} className="text-xs font-medium text-slate-500">
        <Link href={withLocale(locale, "/")} className="hover:text-emerald-700 hover:underline">
          {isZh ? "首页" : "Home"}
        </Link>{" "}
        /{" "}
        {stateMeta && (
          <>
            <Link
              href={withLocale(locale, `/${stateMeta.slug}`)}
              className="hover:text-emerald-700 hover:underline"
            >
              {stateDisplay}
            </Link>{" "}
            /{" "}
            <Link
              href={withLocale(locale, `/${stateMeta.slug}/${clinic.suburbSlug}`)}
              className="hover:text-emerald-700 hover:underline"
            >
              {clinic.suburb} {clinic.postcode}
            </Link>
          </>
        )}
      </nav>

      <header className="rounded-3xl bg-white p-4 shadow-xs ring-1 ring-slate-200 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
            <Info className="h-4 w-4" aria-hidden="true" />
            {localizeClinicBadge(clinic, locale)}
          </span>
          <ClinicConfirmation clinic={clinic} locale={locale} />
        </div>

        <h1 className="hero-title mt-3 font-extrabold text-slate-900">{clinic.name}</h1>

        <p className="mt-3 flex items-start gap-2 text-base text-slate-700">
          <MapPin className="mt-1 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{clinic.address}</span>
        </p>

        <div className="detail-actions mt-4 flex flex-wrap gap-2">
          {clinic.bookingUrl && (
            <a
              data-action="book" href={clinic.bookingUrl}
              target="_blank"
              rel="noreferrer"
              className={callFirst
                ? "inline-flex min-h-12 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
                : "inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"}
            >
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {isZh
                  ? `在线预约 (${clinic.bookingProvider || "官网"})`
                  : `Book Online (${clinic.bookingProvider || "Direct"})`}
              </span>
            </a>
          )}
          {clinic.phone && (
            <a
              data-action="call" href={`tel:${clinic.phone.replace(/[^+\d]/g, "")}`}
              className={`inline-flex min-h-12 items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
                clinic.bookingUrl && !callFirst
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                  : "bg-emerald-700 text-white hover:bg-emerald-800 order-first"
              }`}
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>{callFirst ? (isZh ? "致电确认 " : "Call to check ") : (isZh ? "拨打电话 " : "Call ")}{clinic.phone}</span>
            </a>
          )}
          {clinic.website && (
            <a
              data-action="website" href={clinic.website}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:border-emerald-400 hover:bg-emerald-50"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>{isZh ? "访问诊所官网" : "Clinic website"}</span>
            </a>
          )}
          <a
            data-action="directions" href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            <span>{isZh ? "Google 地图导航" : "Directions"}</span>
          </a>
        </div>

        <div id="fees" className="mt-4 scroll-mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          <h2 className="font-semibold text-slate-900">
            {clinic.category==="gp" ? isZh ? clinic.name+" 看 GP 能免自付吗？" : "Does "+clinic.name+" bulk bill?" : isZh ? "费用政策与信息来源" : "Billing and sources"}
          </h2>
          {clinic.category === "gp"
            ? <GPVisitRules evidence={clinic.gpEvidence} locale={locale} detail />
            : <p className="mt-1">{localizeBillingNote(clinic, locale)}</p>}
          {clinic.gpEvidence?.feeUrl && (
            <p className="mt-2 text-sm">
              <a href={clinic.gpEvidence.feeUrl} data-action="fees" target="_blank" rel="noreferrer" className="font-semibold text-emerald-800 underline">
                {isZh ? "诊所收费说明" : "Clinic fee policy"}
              </a>
              {" · "}{isZh ? "网页核对 " : "Page checked "}{clinic.gpEvidence.checkedAt}
              {!clinic.gpEvidence.government && (isZh ? " · 本次政府专门名录未匹配到该诊所" : " · No match in this government finder snapshot")}
            </p>
          )}
          {clinic.gpEvidence?.hours && clinic.gpEvidence.hours.hoursSource !== clinic.gpEvidence.feeUrl && (
            <a href={clinic.gpEvidence.hours.hoursSource} data-action="website" target="_blank" rel="noreferrer" className="font-semibold text-emerald-800 underline">
              {isZh ? "诊所营业时间" : "Clinic opening hours"}
            </a>
          )}
          {(clinic.openWeekends || (clinic.languages && clinic.languages.length > 0)) && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
              {clinic.openWeekends && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-800 ring-1 ring-emerald-200">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {clinic.open7Days
                    ? isZh
                      ? "官网标注：一周 7 天营业"
                      : "Website states: Open 7 Days"
                    : clinic.openSaturday && clinic.openSunday
                      ? isZh
                        ? "官网标注：周六及周日营业"
                        : "Website states: Open Saturday & Sunday"
                      : isZh
                        ? "官网标注：周末营业"
                        : "Website states: Open Weekends"}
                </span>
              )}
              {clinic.languages && clinic.languages.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-3 py-1 text-slate-800 ring-1 ring-slate-200">
                  <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                  {isZh
                    ? `官网标注语言：${clinic.languages.join(" / ")}`
                    : `Languages on site: ${clinic.languages.join(", ")}`}
                </span>
              )}
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">
            {clinic.sourceUrl !== clinic.gpEvidence?.feeUrl && <>
            {isZh ? "资料来源 " : "Source "}
            <a href={clinic.sourceUrl} target="_blank" rel="noreferrer" className="font-medium underline">
              {clinic.sourceName}
            </a>{" "}
            · {isZh ? `最近同步 ${clinic.verifiedAt}` : `Last synced ${clinic.verifiedAt}`}
            {" · "}</>}{localizeCategoryLabel(clinic, locale)}{clinic.medicareProgram && " · " + clinic.medicareProgram}
            {clinic.lspn ? ` · Medicare LSPN: ${clinic.lspn}` : ""}
          </p>
        </div>
      </header>

      <ClinicMap
        clinics={[clinic, ...nearby]}
        centerLat={clinic.lat}
        centerLng={clinic.lng}
        heightClass="h-[340px]"
        locale={locale}
      />

      {nearby.length > 0 && (
        <section>
          <div className="flex items-center justify-between gap-2">
            <h2 className="section-title font-bold text-slate-900">
              {gp ? (isZh ? "附近其他家庭医生" : "Other GPs nearby") : isZh
                ? `${clinic.suburb} 周边其他诊所`
                : `Other clinics near ${clinic.suburb}`}
            </h2>
            {stateMeta && (
              <Link
                href={withLocale(locale, `/${stateMeta.slug}/${clinic.suburbSlug}`)}
                className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {isZh ? `查看 ${clinic.suburb} 全部诊所` : `All ${clinic.suburb} clinics`}
              </Link>
            )}
          </div>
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
