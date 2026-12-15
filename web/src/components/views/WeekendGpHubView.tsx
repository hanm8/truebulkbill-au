import Link from "next/link";
import { DATASET_STATS } from "@/lib/clinics";
import { localizeStateName, withLocale, type Locale } from "@/lib/i18n";
import { breadcrumbLd, faqLd, absUrl, ldGraph, sectionListLd, type Faq } from "@/lib/jsonld";
import {
  Crumbs,
  ExploreLinks,
  FaqSection,
  HubHeader,
  IndependentNote,
  JsonLd,
  StateGroups,
  StatTiles,
} from "@/components/seo/SeoParts";
import { WEBSITE_CHECKED_COUNT, WEEKEND_CLINICS, fmt, groupByState, sortForWeekend, topSuburbs } from "@/lib/seo-data";
import { hubPath } from "@/lib/seo-meta";

export function WeekendGpHubView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";
  const path = hubPath("weekend");
  const total = WEEKEND_CLINICS.length;
  const groups = groupByState(WEEKEND_CLINICS);
  const gp = WEEKEND_CLINICS.filter((c) => c.category === "gp").length;
  const ucc = WEEKEND_CLINICS.filter((c) => c.category === "urgent-care").length;
  const other = total - gp - ucc;
  const sevenDay = WEEKEND_CLINICS.filter((c) => c.open7Days === true).length;
  const satAndSun = WEEKEND_CLINICS.filter((c) => c.openSaturday === true && c.openSunday === true).length;
  const booking = WEEKEND_CLINICS.filter((c) => Boolean(c.bookingUrl)).length;
  const hotdoc = WEEKEND_CLINICS.filter((c) => c.bookingProvider === "HotDoc").length;
  const suburbs = topSuburbs(WEEKEND_CLINICS, 18);
  const checked = WEBSITE_CHECKED_COUNT;
  const date = DATASET_STATS.dataDate;
  const crumb = isZh ? "周末营业的 Bulk Billing GP" : "Weekend bulk billing GPs";

  const faqs: Faq[] = isZh
    ? [
        {
          q: "周末哪里可以看 Bulk Billing 的家庭医生？",
          a: "本页列出 " + fmt(total) + " 家网站注明周六或周日营业的诊所，其中 " + fmt(gp) + " 家是列入公开 Bulk Billing 名单的 GP 诊所，" + fmt(ucc) + " 家是 Medicare 紧急护理诊所。",
        },
        {
          q: "周末看 GP 会多收费吗？",
          a: "列入 Bulk Billing 名单的诊所需要为符合条件的 Medicare 服务 Bulk Billing，但不符合条件的服务可能收费。周末预约前，请先问前台这次是否 Bulk Billing。",
        },
        {
          q: "哪些诊所 7 天营业？",
          a: "本页有 " + fmt(sevenDay) + " 家诊所的网站注明 7 天营业，它们在各州列表中排在最前面。",
        },
        {
          q: "营业时间是怎么得出的？",
          a: "我们检查了 " + fmt(checked) + " 个能正常访问的诊所网站，记录其中列出周六或周日营业时间的诊所（数据同步于 " + date + "）。没有被标记的诊所也可能周末营业，营业时间也会变化，出发前请先确认。",
        },
      ]
    : [
        {
          q: "Where can I see a bulk billing GP on the weekend?",
          a: "This page lists " + fmt(total) + " clinics whose websites show Saturday or Sunday hours: " + fmt(gp) + " GP clinics on the public bulk billing listing and " + fmt(ucc) + " Medicare Urgent Care Clinics.",
        },
        {
          q: "Do bulk billing GPs charge more on weekends?",
          a: "Practices on the bulk billing listing must bulk bill eligible Medicare services, but services that are not eligible can still be charged. Ask reception whether your weekend appointment will be bulk billed before you go.",
        },
        {
          q: "Which bulk billing clinics are open 7 days?",
          a: fmt(sevenDay) + " clinics on this page say on their websites that they open 7 days. They are listed first in each state.",
        },
        {
          q: "How do you know a clinic is open on weekends?",
          a: "We checked " + fmt(checked) + " clinic websites that loaded and recorded the ones listing Saturday or Sunday hours (synced " + date + "). A clinic without the flag may still open on weekends, and hours change, so check before you travel.",
        },
      ];

  const jsonLd = ldGraph(
    breadcrumbLd(locale, [{ name: crumb, path }]),
    sectionListLd(
      isZh ? "按州划分的周末营业诊所" : "Weekend bulk billing clinics by state",
      groups.map((g) => ({
        name: localizeStateName(g.code, g.name, locale) + " (" + g.clinics.length + ")",
        url: absUrl(locale, path) + "#" + g.slug,
      }))
    ),
    faqLd(faqs)
  );

  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <JsonLd data={jsonLd} />
      <Crumbs locale={locale} trail={[{ name: crumb, path }]} />
      <HubHeader
        locale={locale}
        title={isZh ? "周末营业的 Bulk Billing GP：周六、周日与 7 天诊所" : "Weekend bulk billing GPs: Saturday, Sunday and 7-day clinics"}
        image="/images/service-gp-consult.jpg"
        imageAlt={isZh ? "澳洲家庭医生正在问诊" : "Australian GP consulting with a patient"}
      >
        <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
          {isZh ? (
            <>
              <strong>{fmt(total)}</strong> 家诊所的网站注明周六或周日营业：{fmt(gp)} 家 Bulk Billing GP 诊所、
              {fmt(ucc)} 家 Medicare 紧急护理诊所{other > 0 ? "，以及 " + fmt(other) + " 家其他诊所" : ""}。其中{" "}
              {fmt(sevenDay)} 家 7 天营业，{fmt(booking)} 家可直接在线预约。
            </>
          ) : (
            <>
              <strong>{fmt(total)}</strong> clinics list Saturday or Sunday hours on their websites: {fmt(gp)} bulk
              billing GP clinics, {fmt(ucc)} Medicare Urgent Care Clinics
              {other > 0 ? " and " + fmt(other) + " other clinics" : ""}. {fmt(sevenDay)} open 7 days and{" "}
              {fmt(booking)} take online bookings.
            </>
          )}
        </p>
        <StatTiles
          tiles={[
            { value: sevenDay, label: isZh ? "7 天营业" : "Open 7 days", tone: "emerald" },
            { value: satAndSun, label: isZh ? "周六及周日" : "Sat & Sun", tone: "sky" },
            { value: hotdoc, label: isZh ? "HotDoc 在线预约" : "Book via HotDoc", tone: "slate" },
          ]}
        />
      </HubHeader>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-600 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">{isZh ? "数据说明" : "How these hours were found"}</h2>
        <p className="mt-1">
          {isZh
            ? "周末营业标记来自我们能打开的 " + fmt(checked) + " 个诊所网站，并非全部诊所。没有标记的诊所也可能周末营业。澳洲卫生部表示 Medicare 紧急护理诊所全年每天开放，各诊所时间不同。"
            : "Weekend flags come from the " + fmt(checked) + " clinic websites we could read, not from every clinic. A clinic without a flag may still open on weekends. The Department of Health says Medicare Urgent Care Clinics open every day of the year, with hours that vary by clinic."}{" "}
          <Link href={withLocale(locale, hubPath("ucc"))} className="font-semibold text-emerald-700 hover:underline">
            {isZh ? "查看全部紧急护理诊所 →" : "See every Urgent Care Clinic →"}
          </Link>
        </p>
      </section>

      <section aria-labelledby="weekend-suburbs-heading">
        <h2 id="weekend-suburbs-heading" className="section-title font-bold text-slate-900">
          {isZh ? "周末营业诊所最多的城区" : "Suburbs with the most weekend clinics"}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {suburbs.map(({ suburb, count }) => (
            <Link
              key={suburb.stateSlug + "-" + suburb.suburbSlug}
              href={withLocale(locale, "/" + suburb.stateSlug + "/" + suburb.suburbSlug)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs transition hover:border-emerald-400 hover:bg-emerald-50/50"
            >
              <div className="font-bold text-slate-900">
                {suburb.suburb} <span className="font-semibold text-emerald-700">{suburb.state}</span>
              </div>
              <div className="mt-0.5 text-slate-500">
                {isZh ? count + " 家周末营业" : count + (count === 1 ? " weekend clinic" : " weekend clinics")}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="weekend-list-heading">
        <h2 id="weekend-list-heading" className="section-title font-bold text-slate-900">
          {isZh ? "按州浏览全部 " + fmt(total) + " 家周末营业诊所" : "All " + fmt(total) + " weekend clinics by state"}
        </h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">
          {isZh
            ? "每个州内 7 天营业的诊所排在最前，其次是可在线预约的诊所。"
            : "In each state, 7-day clinics come first, then clinics with online booking."}
        </p>
        <StateGroups
          groups={groups}
          locale={locale}
          variant="weekend"
          unitEn="clinics"
          unitZh="家诊所"
          sort={sortForWeekend}
        />
      </section>

      <FaqSection locale={locale} faqs={faqs} />
      <IndependentNote locale={locale} />
      <ExploreLinks locale={locale} skipHub="weekend" />
    </div>
  );
}
