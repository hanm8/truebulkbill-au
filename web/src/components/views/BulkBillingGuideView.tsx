import { FeeLinks } from "./FeeQuestionView";
import Link from "next/link";
import { DATASET_STATS } from "@/lib/clinics";
import { SITE_URL, withLocale, type Locale } from "@/lib/i18n";
import { CITY_SLUGS, CITY_META, cityPath } from "@/lib/cities";
import { GP_CLINICS, MRI_CLINICS, UCC_CLINICS, fmt } from "@/lib/seo-data";
import { hubPath } from "@/lib/seo-meta";
import { absUrl, breadcrumbLd, faqLd, ldGraph, type Faq } from "@/lib/jsonld";
import { Crumbs, ExploreLinks, FaqSection, IndependentNote, JsonLd } from "@/components/seo/SeoParts";

const SOURCES = [
  {
    href: "https://www.health.gov.au/our-work/bulk-billing-incentives-in-general-practice/about",
    en: "Department of Health: About bulk billing incentives in general practice (BBPIP)",
    zh: "澳洲卫生部：关于全科 Bulk Billing 激励措施 (BBPIP)",
  },
  {
    href: "https://www.health.gov.au/our-work/bulk-billing-incentives-in-general-practice",
    en: "Department of Health: Bulk billing incentives in general practice",
    zh: "澳洲卫生部：全科 Bulk Billing 激励措施",
  },
  {
    href: "https://www.health.gov.au/find-a-medicare-ucc/when-to-visit",
    en: "Department of Health: When to visit a Medicare Urgent Care Clinic",
    zh: "澳洲卫生部：何时去 Medicare 紧急护理诊所",
  },
  {
    href: "https://www.health.gov.au/topics/diagnostic-imaging/what-were-doing-about-diagnostic-imaging",
    en: "Department of Health: What we're doing about diagnostic imaging",
    zh: "澳洲卫生部：医学影像相关说明",
  },
  {
    href: "https://www.servicesaustralia.gov.au/child-dental-benefits-schedule",
    en: "Services Australia: Child Dental Benefits Schedule",
    zh: "Services Australia：儿童牙科福利计划 (CDBS)",
  },
  {
    href: "https://www.health.gov.au/our-work/better-access-initiative",
    en: "Department of Health: Better Access initiative (mental health)",
    zh: "澳洲卫生部：Better Access 心理健康计划",
  },
];

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="section-title scroll-mt-24 font-bold text-slate-900">
      {children}
    </h2>
  );
}

const CARD = "rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8";
const BODY = "mt-3 space-y-3 text-sm leading-relaxed text-slate-600 sm:text-base";
const A = "font-semibold text-emerald-700 hover:underline";

export function BulkBillingGuideView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";
  const path = hubPath("guide");
  const date = DATASET_STATS.dataDate;
  const gp = fmt(GP_CLINICS.length);
  const ucc = fmt(UCC_CLINICS.length);
  const mri = fmt(MRI_CLINICS.length);
  const crumb = isZh ? "Bulk Billing 是什么" : "What is bulk billing?";
  const title = isZh ? "澳洲 Bulk Billing 是什么？全额报销规则、新政与怎么报销" : "What is bulk billing? A plain-English guide for Australia";

  const faqs: Faq[] = isZh
    ? [
        {
          q: "Bulk Billing 是什么意思？",
          a: "Bulk Billing 指医生直接向 Medicare 收取该次服务的费用，并以 Medicare 报销额作为全部费用。你只需出示 Medicare 卡，不用付钱，也不用自己申请报销。",
        },
        {
          q: "Bulk Billing 和私人收费有什么区别？",
          a: "私人收费时，诊所自行定价，你先付费，再拿回 Medicare 报销，差额（gap）由你自付。Bulk Billing 时你自付 $0。",
        },
        {
          q: "2025 年 11 月 1 日起 Bulk Billing 有什么变化？",
          a: "Bulk Billing 激励金的适用范围扩大到所有符合 Medicare 条件的患者，同时推出 BBPIP：参与诊所必须为所有符合条件的患者 Bulk Billing 所有符合条件的服务，可获得额外 12.5% 的季度激励金。",
        },
        {
          q: "列入 Bulk Billing 名单的诊所会收我钱吗？",
          a: "参与 BBPIP 的诊所须为符合条件的 Medicare 服务 Bulk Billing，但不符合条件的服务（以及没有 Medicare 的人）可能收费。预约时请问清楚。",
        },
        {
          q: "怎么找到 Bulk Billing 的 GP？",
          a: "TrueBulkBill AU 收录了 " + gp + " 家列入澳洲政府公开 Bulk Billing GP 名单的诊所（数据同步于 " + date + "）。输入邮编或城区即可查找，或按首府城市浏览。",
        },
      ]
    : [
        {
          q: "What does bulk billing mean?",
          a: "Bulk billing means the doctor bills Medicare directly for the service and accepts the Medicare benefit as full payment. You show your Medicare card, pay nothing and have nothing to claim.",
        },
        {
          q: "What is the difference between bulk billing and private billing?",
          a: "With private billing the clinic sets its own fee, you pay it, and Medicare refunds the rebate. The difference (the gap) is your out-of-pocket cost. With bulk billing you pay $0.",
        },
        {
          q: "What changed with bulk billing on 1 November 2025?",
          a: "Bulk billing incentives were extended to all Medicare-eligible patients, and the Bulk Billing Practice Incentive Program (BBPIP) began. Participating practices must bulk bill every eligible service for every Medicare-eligible patient and receive an extra 12.5% quarterly incentive payment.",
        },
        {
          q: "Can a bulk billing clinic still charge me?",
          a: "Practices in BBPIP must bulk bill eligible Medicare services, but they can charge for services that are not eligible, and for people without Medicare. Ask when you book.",
        },
        {
          q: "How do I find a bulk billing GP near me?",
          a: "TrueBulkBill AU lists " + gp + " GP clinics on the Australian Government's public bulk billing listing (synced " + date + "). Search by postcode or suburb, or browse by capital city.",
        },
      ];

  const jsonLd = ldGraph(
    {
      "@type": "Article",
      headline: title,
      description: isZh
        ? "Bulk Billing 的含义、与混合收费和私人收费的区别、2025 年 11 月 1 日新政，以及如何避免 gap 自付费用。"
        : "What bulk billing means, how it differs from mixed and private billing, the 1 November 2025 changes, and how to avoid gap fees.",
      inLanguage: isZh ? "zh-Hans-AU" : "en-AU",
      dateModified: date,
      image: SITE_URL + "/images/hero-au-clinic.jpg",
      mainEntityOfPage: absUrl(locale, path),
      author: { "@type": "Organization", name: "TrueBulkBill AU", url: SITE_URL },
      publisher: { "@type": "Organization", name: "TrueBulkBill AU", url: SITE_URL },
      citation: SOURCES.map((s) => s.href),
    },
    breadcrumbLd(locale, [{ name: crumb, path }]),
    faqLd(faqs)
  );

  const toc = isZh
    ? [
        ["compare", "三种收费方式对比"],
        ["bbpip", "2025 年 11 月 1 日新政 (BBPIP)"],
        ["gap-fees", "如何避免意外的 gap 自付费用"],
        ["other-care", "UCC、MRI、儿童牙科与心理健康"],
        ["sources", "资料来源"],
      ]
    : [
        ["compare", "Bulk, mixed and private billing compared"],
        ["bbpip", "The 1 November 2025 changes (BBPIP)"],
        ["gap-fees", "How to avoid surprise gap fees"],
        ["other-care", "Urgent care, MRI, child dental and mental health"],
        ["sources", "Sources"],
      ];

  const compareCols = isZh
    ? ["Bulk Billing（全额报销）", "混合收费 (Mixed billing)", "私人收费 (Private billing)"]
    : ["Bulk billing", "Mixed billing", "Private billing"];
  const compareRows: [string, string[]][] = isZh
    ? [
        ["谁向 Medicare 收费", ["医生直接向 Medicare 收费", "部分患者或服务 Bulk Billing，其余私人收费", "你付费后自己（或在前台）申请报销"]],
        ["你要付多少", ["$0", "取决于你的情况和服务内容", "诊所收费减去 Medicare 报销额（gap）"]],
        ["常见情况", ["列入公开 Bulk Billing 名单的诊所、Medicare UCC", "只为儿童或优惠卡持有人 Bulk Billing 的诊所", "自行定价的诊所和专科医生"]],
        ["预约前要问", ["这项服务符合 Bulk Billing 条件吗？", "我这次会 Bulk Billing 吗？", "费用是多少？报销后我要自付多少？"]],
      ]
    : [
        ["Who bills Medicare", ["The doctor bills Medicare directly", "Some patients or services are bulk billed, others are charged", "You pay, then claim the rebate (often at the counter)"]],
        ["What you pay", ["$0", "Depends on who you are and the service", "The fee minus the Medicare rebate (the gap)"]],
        ["Typical places", ["Practices on the public bulk billing listing, Medicare UCCs", "Clinics that bulk bill only children or concession card holders", "Clinics and specialists that set their own fees"]],
        ["Ask before booking", ["Is this service eligible for bulk billing?", "Will I be bulk billed for this visit?", "What is the fee, and what will I pay after the rebate?"]],
      ];

  const questions = isZh
    ? [
        "你们是否为所有符合条件的 Medicare 服务 Bulk Billing？",
        "我这次的问诊（例如普通问诊或长时问诊）会 Bulk Billing 吗？",
        "有没有预约费、管理费或不符合条件的项目要收费？",
        "如果需要验血、拍片或转诊，那些服务会 Bulk Billing 吗？",
      ]
    : [
        "Do you bulk bill all eligible Medicare services?",
        "Will this visit (for example a standard or a long consultation) be bulk billed?",
        "Are there booking, admin or other fees for services that aren't eligible?",
        "If I need blood tests, imaging or a referral, will those be bulk billed?",
      ];

  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <JsonLd data={jsonLd} />
      <Crumbs locale={locale} trail={[{ name: isZh ? "指南" : "Guides", path: "/#guides-hubs" }, { name: crumb, path }]} />

      <article className="space-y-8">
        <header className="grid items-center gap-6 rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200 sm:p-8 lg:grid-cols-[1.35fr_0.85fr]">
          <div>
            <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
              {isZh ? "消费者指南 · 更新于 " + date : "Consumer guide · Updated " + date}
            </span>
            <h1 className="hero-title mt-3 font-extrabold text-slate-900">{title}</h1>
            <p className="mt-3 max-w-3xl text-sm text-slate-600 sm:text-base">
              {isZh ? (
                <>
                  <strong>一句话：</strong>Bulk Billing 就是医生直接向 Medicare 收费，你看病自付 $0。但并不是每家诊所、每项服务都 Bulk
                  Billing。本指南用中文讲清楚规则、2025 年 11 月 1 日起的新政，以及预约前该问哪些问题。
                </>
              ) : (
                <>
                  <strong>In one line:</strong> bulk billing means your doctor bills Medicare directly and you pay
                  nothing. Not every clinic or service is bulk billed, though. This guide explains the rules, the
                  changes from 1 November 2025, and what to ask before you book.
                </>
              )}
            </p>
            <nav aria-label={isZh ? "目录" : "Contents"} className="mt-5">
              <ol className="grid gap-1 text-sm">
                {toc.map(([id, label], i) => (
                  <li key={id}>
                    <a href={"#" + id} className="inline-flex min-h-10 items-center gap-2 text-emerald-800 hover:underline">
                      <span className="text-xs font-bold text-slate-400">{i + 1}</span>
                      {label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 lg:block">
            <img
              src="/images/hero-au-clinic.jpg"
              alt={isZh ? "澳洲社区诊所候诊区" : "Waiting area of an Australian community clinic"}
              width={1200}
              height={900}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
        </header>

        <section aria-labelledby="compare" className={CARD}>
          <H2 id="compare">{isZh ? "1. Bulk Billing、混合收费与私人收费" : "1. Bulk billing vs mixed billing vs private billing"}</H2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">{isZh ? "三种收费方式对比" : "Comparison of bulk, mixed and private billing"}</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-40 p-4" />
                  {compareCols.map((c, i) => (
                    <th
                      key={c}
                      scope="col"
                      className={"p-4 font-bold " + (i === 0 ? "bg-emerald-50 text-emerald-900" : i === 1 ? "bg-sky-50 text-sky-900" : "bg-slate-100 text-slate-900")}
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {compareRows.map(([label, cells]) => (
                  <tr key={label}>
                    <th scope="row" className="p-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                      {label}
                    </th>
                    {cells.map((cell, i) => (
                      <td key={i} className={"p-4 align-top " + (i === 0 ? "font-semibold text-emerald-900" : "")}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-slate-600">
            {isZh
              ? "注意：Bulk Billing 只适用于有 Medicare 的人和符合条件的 Medicare 服务。没有 Medicare 的访客或部分签证持有人通常需要付费。"
              : "Bulk billing only applies to people enrolled in Medicare and to eligible Medicare services. Visitors and some visa holders without Medicare usually pay a fee."}
          </p>
        </section>

        <section aria-labelledby="bbpip" className={CARD}>
          <H2 id="bbpip">{isZh ? "2. 2025 年 11 月 1 日起的新政 (BBPIP)" : "2. The 1 November 2025 changes (BBPIP)"}</H2>
          <div className={BODY}>
            {isZh ? (
              <>
                <p>从 2025 年 11 月 1 日起，澳洲政府做了两项调整：</p>
                <ul className="list-disc space-y-2 pl-5">
                  <li>
                    <strong>Bulk Billing 激励金扩大到所有符合 Medicare 条件的患者。</strong>
                    以前主要针对儿童和优惠卡持有人，现在医生为任何符合条件的患者 Bulk Billing 都能获得这笔额外的 MBS 付款。
                  </li>
                  <li>
                    <strong>推出 Bulk Billing Practice Incentive Program (BBPIP)。</strong>
                    参与的诊所必须为所有符合 Medicare 条件的患者 Bulk Billing 所有符合条件的服务，可获得相当于 MBS 报销额 12.5%
                    的额外季度激励金，由 GP 和诊所平分。诊所须注册 MyMedicare，并在 Healthdirect 全国卫生服务名录 (NHSD)
                    中登记为全额 Bulk Billing 诊所；患者本人不需要注册 MyMedicare。
                  </li>
                </ul>
                <p>
                  本名录目前收录了{" "}
                  <strong>{gp}</strong> 家列入公开 Bulk Billing GP 名单的诊所（数据同步于 {date}
                  ），这是本站的数据副本，并非全国官方总数。
                </p>
                <p>
                  对你来说：在参与 BBPIP 的诊所，符合条件的问诊应当自付 $0；但不符合条件的服务仍可能收费，所以预约时仍要确认。
                </p>
              </>
            ) : (
              <>
                <p>From 1 November 2025 the Australian Government made two changes:</p>
                <ul className="list-disc space-y-2 pl-5">
                  <li>
                    <strong>Bulk billing incentives now cover every Medicare-eligible patient.</strong> These extra MBS
                    payments used to target mainly children and concession card holders. Doctors now receive them when
                    they bulk bill any eligible patient.
                  </li>
                  <li>
                    <strong>The Bulk Billing Practice Incentive Program (BBPIP) began.</strong> Participating practices
                    must bulk bill every eligible service for every Medicare-eligible patient. In return they receive an
                    extra quarterly payment of 12.5% of the MBS benefits from eligible services, split evenly between the
                    GP and the practice. Practices must be registered with MyMedicare and listed as fully bulk billing in
                    healthdirect&apos;s National Health Services Directory. You do not need to register with MyMedicare
                    yourself.
                  </li>
                </ul>
                <p>
                  This directory currently holds <strong>{gp}</strong> GP clinics from the public bulk billing listing (synced{" "}
                  {date}). That is our copy of the data, not an official national total.
                </p>
                <p>
                  What it means for you: at a BBPIP practice, an eligible consultation should cost $0. Services that
                  aren&apos;t eligible can still be charged, so it is still worth asking when you book.
                </p>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="gap-fees" className={CARD}>
          <H2 id="gap-fees">{isZh ? "3. 如何避免意外的 gap 自付费用" : "3. How to avoid surprise gap fees"}</H2>
          <div className={BODY}>
            <p>
              {isZh
                ? "gap（差价）是诊所收费减去 Medicare 报销额后你要自付的部分。预约时可以向前台问这些问题："
                : "The gap is the difference between what the clinic charges and the Medicare rebate. It is what you pay. Ask reception these questions when you book:"}
            </p>
            <ol className="list-decimal space-y-1.5 pl-5">
              {questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ol>
            <p>
              {isZh ? (
                <>
                  看收据上的 MBS 项目编号：<strong>Item 23</strong> 是普通 GP 问诊（Level B，20 分钟以内），<strong>Item 36</strong>{" "}
                  是长时问诊（Level C，20–39 分钟）。如果收据显示你付了钱，可以对照 Medicare 报销额算出 gap。用我们的{" "}
                  <Link href={withLocale(locale, "/tools/gap-fee-calculator")} className={A}>
                    Medicare 报销与 Gap 差价计算器
                  </Link>{" "}
                  算一算全家一年能省多少。
                </>
              ) : (
                <>
                  Check the MBS item number on your receipt. <strong>Item 23</strong> is a standard GP consultation (Level
                  B, under 20 minutes) and <strong>Item 36</strong> is a long consultation (Level C, 20–39 minutes). If you
                  paid, compare the fee with the Medicare rebate to see your gap. Our{" "}
                  <Link href={withLocale(locale, "/tools/gap-fee-calculator")} className={A}>
                    Medicare rebate &amp; gap fee calculator
                  </Link>{" "}
                  shows how much your family could save each year.
                </>
              )}
            </p>
          </div>
        </section>

        <section aria-labelledby="other-care" className={CARD}>
          <H2 id="other-care">
            {isZh ? "4. 紧急护理、MRI、儿童牙科与心理健康" : "4. Urgent care, MRI, child dental and mental health"}
          </H2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-sky-50/70 p-5 text-sm leading-relaxed text-slate-700">
              <h3 className="text-base font-bold text-slate-900">
                {isZh ? "Medicare 紧急护理诊所 (UCC)" : "Medicare Urgent Care Clinics"}
              </h3>
              <p className="mt-1.5">
                {isZh
                  ? "处理紧急但不危及生命的问题，Bulk Billing、免预约、无需转诊，全年每天开放。危及生命的情况请拨打 000。本名录收录 " + ucc + " 家。"
                  : "For urgent but not life-threatening problems. Bulk billed, walk-in, no referral, open every day of the year. For a life-threatening emergency call 000. This directory lists " + ucc + "."}
              </p>
              <Link href={withLocale(locale, hubPath("ucc"))} className={"mt-2 inline-block text-sm " + A}>
                {isZh ? "查找 UCC →" : "Find a UCC →"}
              </Link>
            </div>
            <div className="rounded-2xl bg-violet-50/70 p-5 text-sm leading-relaxed text-slate-700">
              <h3 className="text-base font-bold text-slate-900">{isZh ? "Medicare MRI" : "Medicare MRI scans"}</h3>
              <p className="mt-1.5">
                {isZh
                  ? "Medicare 只为有效转诊、在认可设备上进行的 MBS 项目报销。GP 能申请的 MRI 范围有限，专科医生更广。影像机构自行定价，可能有 gap。本名录收录 " + mri + " 个 Medicare 认可网点。"
                  : "Medicare pays for MBS-listed scans on eligible machines with a valid referral. GPs can request a limited range; specialists more. Providers set their own fees, so there may be a gap. This directory lists " + mri + " Medicare-eligible sites."}
              </p>
              <Link href={withLocale(locale, hubPath("mri"))} className={"mt-2 inline-block text-sm " + A}>
                {isZh ? "查找 MRI 网点 →" : "Find an MRI site →"}
              </Link>
            </div>
            <div className="rounded-2xl bg-emerald-50/70 p-5 text-sm leading-relaxed text-slate-700">
              <h3 className="text-base font-bold text-slate-900">
                {isZh ? "儿童牙科福利计划 (CDBS)" : "Child Dental Benefits Schedule (CDBS)"}
              </h3>
              <p className="mt-1.5">
                {isZh
                  ? "符合条件的 0–17 岁儿童（有 Medicare，且家庭领取特定的政府补助）可在连续两个日历年内获得有上限的基础牙科福利，包括检查、X 光、洁牙、补牙、根管和拔牙，不含正畸和美容牙科。上限金额每年 1 月 1 日调整，请以 Services Australia 公布为准。"
                  : "Eligible children aged 0–17 (on Medicare, with a family receiving certain government payments) get a capped benefit for basic dental care over two consecutive calendar years: check-ups, X-rays, cleaning, fillings, root canals and extractions. Orthodontic and cosmetic work is not covered. The cap is indexed every 1 January; see Services Australia for the current amount."}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-100 p-5 text-sm leading-relaxed text-slate-700">
              <h3 className="text-base font-bold text-slate-900">
                {isZh ? "心理健康治疗计划 (Better Access)" : "Mental Health Treatment Plans (Better Access)"}
              </h3>
              <p className="mt-1.5">
                {isZh
                  ? "有心理健康治疗计划（通常由你的 GP 制定）的患者，每个日历年可获得最多 10 次个人和 10 次团体心理治疗的 Medicare 报销。心理咨询师自行定价，请先问是否 Bulk Billing。"
                  : "With a mental health treatment plan (usually from your GP), Medicare pays a rebate for up to 10 individual and 10 group therapy sessions each calendar year. Psychologists set their own fees, so ask whether they bulk bill."}
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="find-care" className={CARD}>
          <h2 id="find-care" className="section-title font-bold text-slate-900">
            {isZh ? "在你的城市找 Bulk Billing 医生" : "Find a bulk billing doctor in your city"}
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {CITY_SLUGS.map((slug) => (
              <Link
                key={slug}
                href={withLocale(locale, cityPath(slug))}
                className="inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:border-emerald-400 hover:bg-emerald-50/50"
              >
                {isZh ? CITY_META[slug].nameZh : CITY_META[slug].name}
              </Link>
            ))}
          </div>
        </section>

        <FaqSection locale={locale} faqs={faqs} />

        <section aria-labelledby="sources" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 id="sources" className="scroll-mt-24 text-base font-bold text-slate-900">
            {isZh ? "5. 资料来源" : "5. Sources"}
          </h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {SOURCES.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noreferrer" className="text-emerald-800 underline">
                  {isZh ? s.zh : s.en}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            {isZh
              ? "本指南为一般信息，不构成医疗或财务建议。政策可能变化，请以上述政府页面为准。"
              : "This guide is general information, not medical or financial advice. Rules change, so rely on the government pages above."}
          </p>
        </section>
      </article>

      <IndependentNote locale={locale} />
      <FeeLinks locale={locale}/>
      <ExploreLinks locale={locale} skipHub="guide" />
    </div>
  );
}
