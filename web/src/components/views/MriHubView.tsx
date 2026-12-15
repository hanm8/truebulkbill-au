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
import { MRI_CLINICS, fmt, groupByState, sortBySuburb, topSuburbs } from "@/lib/seo-data";
import { hubPath } from "@/lib/seo-meta";

export function MriHubView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";
  const path = hubPath("mri");
  const total = MRI_CLINICS.length;
  const groups = groupByState(MRI_CLINICS);
  const suburbs = topSuburbs(MRI_CLINICS, 18);
  const withLspn = MRI_CLINICS.filter((c) => Boolean(c.lspn)).length;
  const date = DATASET_STATS.dataDate;
  const title = isZh ? "澳洲 Bulk Billing MRI：Medicare 认可的核磁共振网点" : "Bulk billing MRI: Medicare-eligible MRI sites in Australia";
  const crumb = isZh ? "Bulk Billing MRI" : "Bulk billing MRI";

  const faqs: Faq[] = isZh
    ? [
        {
          q: "MRI 核磁共振可以 Bulk Billing 吗？",
          a: "可以，但不是自动的。Medicare 只为 MBS 列出的 MRI 项目、在认可的设备上、并持有有效转诊单的扫描支付报销。影像机构自行定价：如果机构选择 Bulk Billing，你无需自付；否则需要支付 gap 差价。预约前请问清楚。",
        },
        {
          q: "GP 开的 MRI 转诊和专科医生开的有什么区别？",
          a: "GP 只能为有限的身体部位和特定临床情况申请 Medicare 报销的 MRI（例如部分头部、颈椎和膝关节检查，且有年龄限制）；专科医生可申请的范围更广。如果转诊不符合 MBS 条件，扫描可能完全没有 Medicare 报销。",
        },
        {
          q: "什么是 LSPN？",
          a: "LSPN（Location Specific Practice Number，地点专属执业编号）是 Medicare 分配给每个注册影像地点的编号，用于申领 Medicare 报销。本页收录的 " + fmt(withLspn) + " 个 MRI 网点均附有 LSPN。",
        },
        {
          q: "TrueBulkBill AU 能保证 MRI 免费吗？",
          a: "不能。本页列出的是澳洲卫生部公开的 Medicare 认可 MRI 网点（数据同步于 " + date + "），并不代表每次扫描都 Bulk Billing。费用取决于你的转诊单、MBS 项目和影像机构的收费。",
        },
      ]
    : [
        {
          q: "Is MRI bulk billed in Australia?",
          a: "Sometimes. Medicare pays a benefit only for MBS-listed MRI items, done on eligible equipment, with a valid referral. Imaging providers set their own fees: if the provider chooses to bulk bill you, you pay nothing; otherwise you pay a gap. Always ask before you book.",
        },
        {
          q: "What is the difference between a GP and a specialist MRI referral?",
          a: "GPs can request Medicare-funded MRI only for a limited set of body areas and clinical indications (for example some head, cervical spine and knee scans, with age limits). Specialists can request a wider range. If your referral does not meet the MBS rules, the scan may have no Medicare rebate at all.",
        },
        {
          q: "What is an LSPN?",
          a: "An LSPN (Location Specific Practice Number) is the number Medicare allocates to each registered diagnostic imaging site so it can claim Medicare benefits. All " + fmt(withLspn) + " MRI sites on this page carry an LSPN.",
        },
        {
          q: "Does TrueBulkBill AU guarantee a free MRI?",
          a: "No. This page lists Medicare-eligible MRI sites from the Department of Health's public list (synced " + date + "). It does not mean every scan is bulk billed. The cost depends on your referral, the MBS item and the provider's fees.",
        },
      ];

  const jsonLd = ldGraph(
    breadcrumbLd(locale, [{ name: crumb, path }]),
    sectionListLd(
      isZh ? "按州划分的 Medicare MRI 网点" : "Medicare-eligible MRI sites by state",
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
        title={title}
        image="/images/service-mri-imaging.jpg"
        imageAlt={isZh ? "澳洲 MRI 核磁共振影像室" : "Australian MRI imaging suite"}
      >
        <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
          {isZh ? (
            <>
              全澳共 <strong>{fmt(total)}</strong> 个列入澳洲卫生部公开名单的 Medicare 认可 MRI 网点，分布在{" "}
              {groups.length} 个州和领地。“Medicare 认可”表示该设备可以申领 Medicare 报销，
              <strong>不等于一定 Bulk Billing</strong>——预约前请先确认自付费用。
            </>
          ) : (
            <>
              All <strong>{fmt(total)}</strong> Medicare-eligible MRI sites on the Department of Health&apos;s public
              list, across {groups.length} states and territories. Medicare-eligible means the equipment can claim a
              Medicare benefit. <strong>It does not mean the scan is bulk billed</strong>, so confirm the gap before
              you book.
            </>
          )}
        </p>
        <StatTiles
          tiles={[
            { value: total, label: isZh ? "Medicare MRI 网点" : "Medicare MRI sites", tone: "violet" },
            { value: groups.length, label: isZh ? "州 / 领地" : "States & territories", tone: "slate" },
            { value: withLspn, label: isZh ? "附 LSPN 编号" : "With an LSPN", tone: "emerald" },
          ]}
        />
      </HubHeader>

      <section aria-labelledby="mri-rules-heading" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h2 id="mri-rules-heading" className="section-title font-bold text-slate-900">
          {isZh ? "MRI 什么时候能 Bulk Billing？" : "When is an MRI bulk billed?"}
        </h2>
        <ol className="mt-4 grid gap-4 text-sm leading-relaxed text-slate-600 sm:grid-cols-2">
          {(isZh
            ? [
                ["需要有效转诊单", "Medicare 只为有转诊（MBS 中标为 R 类）的 MRI 项目支付报销。没有转诊或转诊不符合条件，就没有 Medicare 报销。"],
                ["GP 转诊范围有限", "GP 只能为部分身体部位和特定临床情况申请 Medicare MRI（例如部分头部、颈椎、膝关节检查，有年龄限制）；专科医生可申请的范围更广。"],
                ["设备必须认可", "只有登记在 Medicare 名单上、持有 LSPN 的设备才能申领报销。本页所有网点都在这份公开名单上。"],
                ["收费由机构决定", "政府设定 Medicare 报销额，但影像机构自行定价。机构选择 Bulk Billing 时你无需自付，否则需要支付差价。"],
              ]
            : [
                ["You need a valid referral", "Medicare pays only for MRI items that are requested (marked R in the MBS). With no referral, or a referral that does not meet the rules, there is no Medicare rebate."],
                ["GP referrals are limited", "GPs can request Medicare MRI only for some body areas and clinical indications (for example some head, cervical spine and knee scans, with age limits). Specialists can request a wider range."],
                ["The machine must be eligible", "Only equipment registered with Medicare under an LSPN can claim a benefit. Every site on this page is on that public list."],
                ["The provider sets the fee", "The Government sets the Medicare rebate, but imaging providers set their own fees. If they bulk bill you, you pay nothing; if not, you pay the gap."],
              ]
          ).map(([h, p], i) => (
            <li key={h} className="rounded-2xl bg-violet-50/60 p-4">
              <div className="text-xs font-bold text-violet-800">{i + 1}</div>
              <div className="mt-1 font-bold text-slate-900">{h}</div>
              <p className="mt-1">{p}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-slate-600">
          {isZh
            ? "预约时可以问：“我的转诊单符合 Medicare 条件吗？你们会 Bulk Billing 吗？如果不会，我要自付多少？”"
            : "Ask when you book: “Does my referral qualify for Medicare? Will you bulk bill this scan? If not, what will I pay out of pocket?”"}{" "}
          <Link href={withLocale(locale, hubPath("guide"))} className="font-semibold text-emerald-700 hover:underline">
            {isZh ? "阅读 Bulk Billing 指南 →" : "Read our bulk billing guide →"}
          </Link>
        </p>
      </section>

      <section aria-labelledby="mri-suburbs-heading">
        <h2 id="mri-suburbs-heading" className="section-title font-bold text-slate-900">
          {isZh ? "MRI 网点最多的城区" : "Suburbs with the most Medicare MRI sites"}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {suburbs.map(({ suburb, count }) => (
            <Link
              key={suburb.stateSlug + "-" + suburb.suburbSlug}
              href={withLocale(locale, "/" + suburb.stateSlug + "/" + suburb.suburbSlug + "/bulk-billing-mri")}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs transition hover:border-emerald-400 hover:bg-emerald-50/50"
            >
              <div className="font-bold text-slate-900">
                {suburb.suburb} <span className="font-semibold text-emerald-700">{suburb.state}</span>
              </div>
              <div className="mt-0.5 text-slate-500">
                {isZh ? count + " 个 MRI 网点" : count + (count === 1 ? " MRI site" : " MRI sites")}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="mri-list-heading">
        <h2 id="mri-list-heading" className="section-title font-bold text-slate-900">
          {isZh ? "按州浏览全部 " + fmt(total) + " 个 Medicare MRI 网点" : "All " + fmt(total) + " Medicare-eligible MRI sites by state"}
        </h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">
          {isZh
            ? "公开名单不含电话号码。点击网点名称查看地址与地图，再直接联系影像机构确认费用。"
            : "The public list has no phone numbers. Open a site for its address and map, then contact the imaging provider to confirm fees."}
        </p>
        <StateGroups
          groups={groups}
          locale={locale}
          variant="mri"
          unitEn="MRI sites"
          unitZh="个网点"
          sort={sortBySuburb}
        />
      </section>

      <FaqSection locale={locale} faqs={faqs} />
      <IndependentNote locale={locale} />
      <ExploreLinks locale={locale} skipHub="mri" />
    </div>
  );
}
