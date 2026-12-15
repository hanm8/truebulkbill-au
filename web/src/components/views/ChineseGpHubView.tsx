import Link from "next/link";
import { DATASET_STATS, getSuburb } from "@/lib/clinics";
import { NATIONWIDE_CHINESE_HUBS, withLocale, type Locale } from "@/lib/i18n";
import { breadcrumbLd, clinicListLd, faqLd, ldGraph, type Faq } from "@/lib/jsonld";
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
import { CHINESE_CLINICS, WEBSITE_CHECKED_COUNT, fmt, groupByState, sortForWeekend } from "@/lib/seo-data";
import { hubPath } from "@/lib/seo-meta";

export function ChineseGpHubView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";
  const path = hubPath("chinese");
  const total = CHINESE_CLINICS.length;
  const groups = groupByState(CHINESE_CLINICS);
  const gp = CHINESE_CLINICS.filter((c) => c.category === "gp").length;
  const mandarin = CHINESE_CLINICS.filter((c) => (c.languages || []).includes("Mandarin")).length;
  const cantonese = CHINESE_CLINICS.filter((c) => (c.languages || []).includes("Cantonese")).length;
  const weekend = CHINESE_CLINICS.filter((c) => c.openWeekends === true).length;
  const booking = CHINESE_CLINICS.filter((c) => Boolean(c.bookingUrl)).length;
  const checked = WEBSITE_CHECKED_COUNT;
  const date = DATASET_STATS.dataDate;
  const crumb = isZh ? "国语 / 粤语 Bulk Billing GP" : "Mandarin & Cantonese bulk billing GPs";

  // Chinese-community suburbs: only those with a live suburb page, with real counts.
  const hubs = NATIONWIDE_CHINESE_HUBS.flatMap((hub) => {
    const sub = getSuburb(hub.state, hub.slug);
    if (!sub) return [];
    const zhCount = CHINESE_CLINICS.filter((c) => c.state === sub.state && c.suburbSlug === sub.suburbSlug).length;
    return [{ hub, sub, zhCount }];
  });

  const faqs: Faq[] = isZh
    ? [
        {
          q: "澳洲哪里有说中文的 Bulk Billing 家庭医生？",
          a: "本页列出 " + fmt(total) + " 家网站注明提供国语或粤语服务的诊所，其中 " + fmt(gp) + " 家是列入公开 Bulk Billing 名单的 GP 诊所，按州分组。",
        },
        {
          q: "怎么确认能看到说中文的医生？",
          a: "诊所网站注明有中文医生，不代表每位医生、每天都能说中文。预约时请直接说明需要国语或粤语医生，并确认该医生当天是否 Bulk Billing。",
        },
        {
          q: "中文服务信息是怎么得出的？",
          a: "我们检查了 " + fmt(checked) + " 个能正常访问的诊所网站，记录其中列出国语、粤语或中文的诊所（数据同步于 " + date + "）。没有被标记的诊所也可能有中文医生。",
        },
        {
          q: "TrueBulkBill AU 是政府网站吗？",
          a: "不是。TrueBulkBill AU 是独立的免费诊所名录，数据来自澳洲联邦卫生部与 Healthdirect 的公开数据集。",
        },
      ]
    : [
        {
          q: "Where can I find a Chinese-speaking bulk billing GP in Australia?",
          a: "This page lists " + fmt(total) + " clinics whose websites mention Mandarin or Cantonese, " + fmt(gp) + " of them GP clinics on the public bulk billing listing, grouped by state.",
        },
        {
          q: "How do I make sure I see a Mandarin or Cantonese speaking doctor?",
          a: "A clinic website listing Chinese does not mean every doctor speaks it every day. Ask for a Mandarin or Cantonese speaking doctor when you book, and confirm that doctor bulk bills.",
        },
        {
          q: "How do you know which clinics speak Chinese?",
          a: "We checked " + fmt(checked) + " clinic websites that loaded and recorded the ones mentioning Mandarin, Cantonese or Chinese (synced " + date + "). Clinics without the flag may still have Chinese-speaking doctors.",
        },
        {
          q: "Is TrueBulkBill AU a government website?",
          a: "No. TrueBulkBill AU is an independent free directory sourced from public Australian Department of Health & Healthdirect datasets.",
        },
      ];

  const jsonLd = ldGraph(
    breadcrumbLd(locale, [{ name: crumb, path }]),
    clinicListLd(
      locale,
      isZh ? "提供国语或粤语服务的 Bulk Billing 诊所" : "Bulk billing clinics listing Mandarin or Cantonese",
      CHINESE_CLINICS
    ),
    faqLd(faqs)
  );

  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <JsonLd data={jsonLd} />
      <Crumbs locale={locale} trail={[{ name: crumb, path }]} />
      <HubHeader
        locale={locale}
        title={isZh ? "澳洲中文 Bulk Billing 家庭医生：国语与粤语诊所" : "Mandarin and Cantonese speaking bulk billing GPs in Australia"}
        image="/images/community-australia.jpg"
        imageAlt={isZh ? "澳洲社区诊所街景" : "Australian community clinic street"}
      >
        <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
          {isZh ? (
            <>
              <strong>{fmt(total)}</strong> 家诊所的网站注明提供中文服务（{fmt(mandarin)} 家国语、{fmt(cantonese)}{" "}
              家粤语），其中 {fmt(gp)} 家是 Bulk Billing GP 诊所，{fmt(weekend)} 家周末营业，{fmt(booking)}{" "}
              家可在线预约。
            </>
          ) : (
            <>
              <strong>{fmt(total)}</strong> clinics list Chinese-speaking doctors on their websites ({fmt(mandarin)}{" "}
              Mandarin, {fmt(cantonese)} Cantonese). {fmt(gp)} are bulk billing GP clinics, {fmt(weekend)} open on
              weekends and {fmt(booking)} take online bookings.
            </>
          )}
        </p>
        <StatTiles
          tiles={[
            { value: mandarin, label: isZh ? "国语 (Mandarin)" : "Mandarin", tone: "emerald" },
            { value: cantonese, label: isZh ? "粤语 (Cantonese)" : "Cantonese", tone: "sky" },
            { value: weekend, label: isZh ? "周末营业" : "Open weekends", tone: "slate" },
          ]}
        />
      </HubHeader>

      <section aria-labelledby="zh-hubs-heading">
        <h2 id="zh-hubs-heading" className="section-title font-bold text-slate-900">
          {isZh ? "热门华人社区" : "Major Chinese-community suburbs"}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {isZh
            ? "城区页面显示该区及周边 10 公里内的全部诊所；括号内为该区注明提供中文服务的诊所数。"
            : "Suburb pages show every clinic in and within 10 km of the suburb. The figure shows clinics in that suburb listing Chinese."}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {hubs.map(({ hub, sub, zhCount }) => (
            <Link
              key={hub.state + "-" + hub.slug}
              href={withLocale(locale, "/" + sub.stateSlug + "/" + sub.suburbSlug)}
              className="rounded-xl border border-emerald-200 bg-white px-3.5 py-3 text-xs transition hover:border-emerald-500 hover:bg-emerald-50/50"
            >
              <div className="font-bold text-slate-900">{hub.label}</div>
              <div className="mt-0.5 text-slate-500">
                {isZh
                  ? sub.totalClinics + " 家诊所 · " + zhCount + " 家中文服务"
                  : sub.totalClinics + (sub.totalClinics === 1 ? " clinic" : " clinics") + " · " + zhCount + " listing Chinese"}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="zh-list-heading">
        <h2 id="zh-list-heading" className="section-title font-bold text-slate-900">
          {isZh ? "按州浏览全部 " + fmt(total) + " 家中文服务诊所" : "All " + fmt(total) + " clinics listing Mandarin or Cantonese, by state"}
        </h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">
          {isZh
            ? "预约时请说明需要国语或粤语医生，医生排班每天不同。"
            : "Ask for a Mandarin or Cantonese speaking doctor when you book, because rosters vary by day."}
        </p>
        <StateGroups
          groups={groups}
          locale={locale}
          variant="chinese"
          unitEn="clinics"
          unitZh="家诊所"
          sort={sortForWeekend}
        />
      </section>

      <FaqSection locale={locale} faqs={faqs} />
      <IndependentNote locale={locale} />
      <ExploreLinks locale={locale} skipHub="chinese" />
    </div>
  );
}
