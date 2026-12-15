import { DATASET_STATS } from "@/lib/clinics";
import { type Locale } from "@/lib/i18n";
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
import { UCC_CLINICS, fmt, groupByState, sortBySuburb } from "@/lib/seo-data";
import { hubPath } from "@/lib/seo-meta";

// Lists below are taken from health.gov.au "When to visit a Medicare Urgent Care Clinic" (last updated 2 October 2026).
const UCC_TREATS_EN = [
  "Minor infections",
  "Minor fractures, sprains, sports injuries, and neck and back pain",
  "Urinary tract infections (UTIs)",
  "Sexually transmitted infections (STIs)",
  "Minor cuts",
  "Insect bites and rashes",
  "Minor eye and ear problems",
  "Respiratory illness",
  "Gastroenteritis",
  "Mild burns",
];
const UCC_TREATS_ZH = [
  "轻微感染",
  "轻微骨折、扭伤、运动损伤，以及颈部和背部疼痛",
  "尿路感染 (UTI)",
  "性传播感染 (STI)",
  "轻微割伤",
  "蚊虫叮咬和皮疹",
  "轻微眼部和耳部问题",
  "呼吸道疾病",
  "肠胃炎",
  "轻度烧伤",
];
const CALL_000_EN = [
  "Chest pain or tightness",
  "Breathing difficulties",
  "Uncontrollable bleeding",
  "Severe burns",
  "Poisoning",
  "Numbness or paralysis",
  "Unconsciousness or unresponsiveness",
  "Seizures",
  "Ongoing fever in infants",
];
const CALL_000_ZH = [
  "胸痛或胸闷",
  "呼吸困难",
  "无法止住的出血",
  "严重烧伤",
  "中毒",
  "麻木或瘫痪",
  "失去意识或没有反应",
  "抽搐 / 癫痫发作",
  "婴儿持续发烧",
];

export function UrgentCareHubView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";
  const path = hubPath("ucc");
  const total = UCC_CLINICS.length;
  const groups = groupByState(UCC_CLINICS);
  const online = UCC_CLINICS.filter((c) => Boolean(c.bookingUrl)).length;
  const date = DATASET_STATS.dataDate;
  const crumb = isZh ? "Medicare 紧急护理诊所 (UCC)" : "Medicare Urgent Care Clinics";

  const faqs: Faq[] = isZh
    ? [
        {
          q: "Medicare 紧急护理诊所 (UCC) 收费吗？",
          a: "持 Medicare 卡就诊不收费。据澳洲卫生部介绍，Medicare UCC 采用 Bulk Billing，无需预约或转诊。就诊时请带上 Medicare 卡或卡号。",
        },
        {
          q: "UCC 和医院急诊 (ED) 有什么区别？",
          a: "UCC 处理紧急但不危及生命的问题，例如轻微骨折、扭伤、割伤和感染。胸痛、呼吸困难、无法止住的出血等危及生命的情况，请拨打 000 或直接去医院急诊，不要去 UCC。",
        },
        {
          q: "UCC 什么时候开门？",
          a: "澳洲卫生部表示 Medicare UCC 全年每天开放，早开晚关。各诊所具体时间不同，出发前请查看诊所网站。",
        },
        {
          q: "全澳有多少家 Medicare UCC？",
          a: "本名录收录了澳洲卫生部公开名单上的 " + fmt(total) + " 家 Medicare UCC（数据同步于 " + date + "），覆盖 " + groups.length + " 个州和领地。",
        },
      ]
    : [
        {
          q: "Are Medicare Urgent Care Clinics free?",
          a: "Yes, if you have a Medicare card. The Department of Health says Medicare UCCs are bulk billed and you don't need an appointment or referral. Bring your Medicare card or number.",
        },
        {
          q: "What is the difference between a Medicare UCC and a hospital emergency department?",
          a: "A UCC treats urgent but not life-threatening problems such as minor fractures, sprains, cuts and infections. For chest pain, breathing difficulties, uncontrollable bleeding or any life-threatening emergency, call 000 or go to an emergency department, not a UCC.",
        },
        {
          q: "When are Medicare Urgent Care Clinics open?",
          a: "The Department of Health says Medicare UCCs are open early and late, every day of the year. Hours vary by clinic, so check its website before you go.",
        },
        {
          q: "How many Medicare Urgent Care Clinics are there in Australia?",
          a: "This directory lists " + fmt(total) + " Medicare UCCs from the Department of Health's public list (synced " + date + "), across " + groups.length + " states and territories.",
        },
      ];

  const jsonLd = ldGraph(
    breadcrumbLd(locale, [{ name: crumb, path }]),
    clinicListLd(locale, isZh ? "全澳 Medicare 紧急护理诊所" : "Medicare Urgent Care Clinics in Australia", UCC_CLINICS),
    faqLd(faqs)
  );

  const cols = isZh
    ? [
        { h: "家庭医生 (GP)", tone: "bg-emerald-50 text-emerald-900", rows: ["常规、预防和慢性病护理", "需要预约（很多 GP 提供当天预约）", "Bulk Billing 取决于诊所", "体检、疫苗、处方、转诊"] },
        { h: "Medicare 紧急护理诊所 (UCC)", tone: "bg-sky-50 text-sky-900", rows: ["紧急但不危及生命的问题", "免预约、无需转诊", "Bulk Billing（带上 Medicare 卡）", "不做慢性病管理或宫颈筛查等预防性检查"] },
        { h: "医院急诊 / 拨打 000", tone: "bg-rose-50 text-rose-900", rows: ["危及生命的疾病或受伤", "立即拨打 000 或去最近的急诊", "紧急情况下先拨打 000，不要因费用犹豫", "胸痛、呼吸困难、无法止住的出血等"] },
      ]
    : [
        { h: "Your GP", tone: "bg-emerald-50 text-emerald-900", rows: ["Routine, preventive and chronic care", "Appointment (many GPs offer same-day)", "Bulk billing depends on the clinic", "Check-ups, vaccines, scripts, referrals"] },
        { h: "Medicare Urgent Care Clinic", tone: "bg-sky-50 text-sky-900", rows: ["Urgent but not life-threatening", "Walk in, no referral needed", "Bulk billed (bring your Medicare card)", "No chronic disease care or cervical screening"] },
        { h: "Emergency department / 000", tone: "bg-rose-50 text-rose-900", rows: ["Life-threatening illness or injury", "Call 000 or go to your nearest ED", "Emergency care comes first: call 000", "Chest pain, breathing difficulty, uncontrollable bleeding"] },
      ];
  const rowLabels = isZh ? ["适合情况", "如何就诊", "费用", "例子 / 限制"] : ["Best for", "How to go", "Cost", "Examples / limits"];

  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <JsonLd data={jsonLd} />
      <Crumbs locale={locale} trail={[{ name: crumb, path }]} />

      <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-900">
        {isZh
          ? "如果你或家人出现危及生命的疾病或受伤，请不要去 UCC。立即拨打 000 或前往最近的医院急诊。"
          : "If you or a loved one has a life-threatening illness or injury, do not go to a UCC. Call 000 or go to your nearest emergency department."}
      </div>

      <HubHeader
        locale={locale}
        title={isZh ? "Medicare 紧急护理诊所 (UCC)：免预约、全额报销" : "Medicare Urgent Care Clinics: walk-in and bulk billed"}
        image="/images/service-urgent-care.jpg"
        imageAlt={isZh ? "澳洲 Medicare 紧急护理诊所诊室" : "Medicare Urgent Care Clinic treatment room in Australia"}
      >
        <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
          {isZh ? (
            <>
              全澳共 <strong>{fmt(total)}</strong> 家 Medicare 紧急护理诊所，分布在 {groups.length} 个州和领地。
              UCC 设在社区诊所内，处理紧急但不危及生命的问题。持 Medicare 卡可全额报销，无需预约或转诊。（常被称为“免费急诊”，但它不是医院急诊。）
            </>
          ) : (
            <>
              All <strong>{fmt(total)}</strong> Medicare Urgent Care Clinics across {groups.length} states and
              territories. UCCs sit in general practice settings and treat urgent but not life-threatening illness
              and injury. They are bulk billed, take walk-ins and need no referral.
            </>
          )}
        </p>
        <StatTiles
          tiles={[
            { value: total, label: isZh ? "紧急护理诊所" : "Urgent Care Clinics", tone: "sky" },
            { value: groups.length, label: isZh ? "州 / 领地" : "States & territories", tone: "slate" },
            { value: online, label: isZh ? "可在线预约 / 排队" : "Online booking link", tone: "emerald" },
          ]}
        />
      </HubHeader>

      <section aria-labelledby="ucc-compare-heading">
        <h2 id="ucc-compare-heading" className="section-title font-bold text-slate-900">
          {isZh ? "GP、UCC 还是急诊 (000)？" : "GP, Medicare UCC or emergency (000)?"}
        </h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">
              {isZh ? "家庭医生、紧急护理诊所与医院急诊的比较" : "Comparison of a GP, a Medicare UCC and a hospital emergency department"}
            </caption>
            <thead>
              <tr>
                <th scope="col" className="w-36 p-4" />
                {cols.map((c) => (
                  <th key={c.h} scope="col" className={"p-4 text-sm font-bold " + c.tone}>
                    {c.h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {rowLabels.map((label, i) => (
                <tr key={label}>
                  <th scope="row" className="p-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                    {label}
                  </th>
                  {cols.map((c) => (
                    <td key={c.h} className="p-4 align-top">
                      {c.rows[i]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-sky-200 bg-white p-5">
            <h3 className="text-base font-bold text-slate-900">{isZh ? "UCC 可以处理" : "A Medicare UCC can help with"}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
              {(isZh ? UCC_TREATS_ZH : UCC_TREATS_EN).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-white p-5">
            <h3 className="text-base font-bold text-rose-900">
              {isZh ? "出现以下情况请拨打 000，不要去 UCC" : "Call 000 (do not go to a UCC) for"}
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
              {(isZh ? CALL_000_ZH : CALL_000_EN).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {isZh ? "以上清单摘自澳洲卫生部 " : "Lists from the Department of Health page "}
          <a
            href="https://www.health.gov.au/find-a-medicare-ucc/when-to-visit"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            {isZh ? "“When to visit a Medicare UCC”" : "“When to visit a Medicare Urgent Care Clinic”"}
          </a>
          {isZh ? "。本站不提供医疗建议。" : ". This site does not give medical advice."}
        </p>
      </section>

      <section aria-labelledby="ucc-list-heading">
        <h2 id="ucc-list-heading" className="section-title font-bold text-slate-900">
          {isZh ? "按州浏览全部 " + fmt(total) + " 家 Medicare UCC" : "All " + fmt(total) + " Medicare Urgent Care Clinics by state"}
        </h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">
          {isZh
            ? "各诊所营业时间不同，出发前请查看诊所网站。"
            : "Opening hours vary by clinic, so check its website before you go."}
        </p>
        <StateGroups
          groups={groups}
          locale={locale}
          variant="ucc"
          unitEn="clinics"
          unitZh="家诊所"
          sort={sortBySuburb}
        />
      </section>

      <FaqSection locale={locale} faqs={faqs} />
      <IndependentNote locale={locale} />
      <ExploreLinks locale={locale} skipHub="ucc" />
    </div>
  );
}
