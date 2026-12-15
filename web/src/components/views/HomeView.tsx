import { FeeLinks } from "./FeeQuestionView";
import Link from "next/link";
import { MapPin, Calculator, BookOpen, Sparkles, ArrowRight } from "lucide-react";
import { DATASET_STATS, STATE_META } from "@/lib/clinics";
import {
  NATIONWIDE_CHINESE_HUBS,
  formatSuburbSummaryLine,
  localizeStateCapital,
  localizeStateName,
  withLocale,
  type Locale,
} from "@/lib/i18n";
import { NearMeFinder } from "@/components/NearMeFinder";
import { ExploreLinks } from "@/components/seo/SeoParts";
import { hubPath } from "@/lib/seo-meta";

export function HomeView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: isZh
      ? [
          {
            "@type": "Question",
            name: "如何在全澳洲查找家庭医生 (GP) 和收费信息？",
            acceptedAnswer: {
              "@type": "Answer",
              text: `在 TrueBulkBill AU 输入澳洲任意邮编、区名或点击“定位附近 (GPS)”，即可检索全澳名录中 ${(DATASET_STATS.byCategory.gp || 0).toLocaleString()} 家 GP 诊所。预约时请向诊所确认本次服务的自付费用。`,
            },
          },
          {
            "@type": "Question",
            name: "2025 年 11 月澳洲 Bulk Billing 新政有哪些变化？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "BBPIP 为符合计划条件的 GP 服务提供激励。诊所是否为本次服务全额报销，请在预约时确认。",
            },
          },
          {
            "@type": "Question",
            name: "澳洲联邦 Medicare 免费急诊诊所 (UCC) 真的完全免费吗？",
            acceptedAnswer: {
              "@type": "Answer",
              text: `是的，全澳 8 个州/领地共 ${DATASET_STATS.byCategory["urgent-care"]} 家联邦 Medicare Urgent Care Clinics 均对持 Medicare 卡居民 100% 全额免费，可看扭伤、缝针、发烧感染等非危及生命急症。`,
            },
          },
        ]
      : [
          {
            "@type": "Question",
            name: "How do I find a GP and check fees in Australia?",
            acceptedAnswer: {
              "@type": "Answer",
              text: `Enter your postcode, suburb, or click 'Near Me (GPS)' on TrueBulkBill AU. We index ${(DATASET_STATS.byCategory.gp || 0).toLocaleString()} GP clinics across all 8 states and territories. Ask the practice about fees and Medicare eligibility before booking.`,
            },
          },
          {
            "@type": "Question",
            name: "What changed with Bulk Billing in Australia since November 2025?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "The Bulk Billing Practice Incentive Program supports eligible GP services. Ask the practice whether your appointment will be bulk billed and whether any fees apply.",
            },
          },
          {
            "@type": "Question",
            name: "Are Medicare Urgent Care Clinics (UCCs) 100% bulk billed?",
            acceptedAnswer: {
              "@type": "Answer",
              text: `Yes. All ${DATASET_STATS.byCategory["urgent-care"]} Federal Medicare Urgent Care Clinics across Australia are 100% bulk billed for Medicare cardholders for urgent, non-life-threatening injuries and illnesses.`,
            },
          },
        ],
  };

  return (
    <div className="space-y-12" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <NearMeFinder
        locale={locale}
        stats={{
          date: DATASET_STATS.dataDate,
          count: DATASET_STATS.totalClinics,
          suburbs: DATASET_STATS.totalSuburbs,
          sites: DATASET_STATS.enrichment?.websitesLiveOk,
        }}
      />

      <FeeLinks locale={locale}/>
      {/* Editorial Care Services Photography Strip */}
      <section aria-labelledby="care-types-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="care-types-heading" className="section-title font-bold text-slate-900">
              {isZh ? "澳洲医疗服务与收费信息" : "Medicare care services across Australia"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {isZh
                ? "浏览诊所与医疗服务信息。GP 收费因医生和服务而异，预约前请确认自付费用。"
                : "Browse clinics and care services. GP fees vary by doctor and service, so confirm out-of-pocket costs before booking."}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              img: "/images/service-gp-consult.jpg",
              alt: isZh ? "澳洲家庭医生诊室问诊实景" : "Australian GP consulting with a patient in a sunlit office",
              badge: isZh ? "收费信息" : "Check fees",
              count: `${(DATASET_STATS.byCategory.gp || 0).toLocaleString()} ${isZh ? "家 GP" : "GPs"}`,
              title: isZh ? "家庭医生" : "GP clinics",
              desc: isZh
                ? "预约前请确认医生是否为本次服务全额报销，以及是否有自付费用。"
                : "Check whether your doctor bulk bills the service and ask about any out-of-pocket fee.",
              href: withLocale(locale, hubPath("weekend")),
            },
            {
              img: "/images/service-urgent-care.jpg",
              alt: isZh ? "澳洲免费急诊诊所洁净诊疗室实景" : "Modern Australian Medicare Urgent Care Clinic consultation suite",
              badge: isZh ? "免预约急诊 · $0" : "Walk-in · $0",
              count: `${DATASET_STATS.byCategory["urgent-care"] || 0} ${isZh ? "家中心" : "centres"}`,
              title: isZh ? "联邦 Medicare 免费急诊 (UCC)" : "Medicare Urgent Care",
              desc: isZh
                ? "扭伤、缝针、感染等非危及生命急症，持 Medicare 卡 100% 免费。"
                : "Extended-hours walk-in urgent care, 100% bulk billed nationwide.",
              href: withLocale(locale, hubPath("ucc")),
            },
            {
              img: "/images/service-mri-imaging.jpg",
              alt: isZh ? "温暖现代化的澳洲 MRI 核磁共振影像室" : "Warm architectural Australian Medicare MRI imaging suite",
              badge: isZh ? "Medicare 认可" : "Medicare Accredited",
              count: `${((DATASET_STATS.byCategory["mri-imaging"] || 0) + (DATASET_STATS.byCategory["pet-imaging"] || 0)).toLocaleString()} ${isZh ? "个扫描点" : "units"}`,
              title: isZh ? "Medicare MRI 与 PET 影像" : "MRI & PET Imaging",
              desc: isZh
                ? "全澳认证核磁与 PET 扫描点，预约时可按转诊单核对是否 0 元报销。"
                : "Licensed Medicare MRI and PET facilities — confirm bulk billing on booking.",
              href: withLocale(locale, hubPath("mri")),
            },
            {
              img: "/images/service-mental-health.jpg",
              alt: isZh ? "澳洲阳光心理健康咨询室实景" : "Peaceful sunlit Australian mental health counselling room",
              badge: isZh ? "联邦资助支持" : "Federally Funded",
              count: `${(DATASET_STATS.byCategory["mental-health"] || 0) + (DATASET_STATS.byCategory["womens-health"] || 0)} ${isZh ? "家专科中心" : "centres"}`,
              title: isZh ? "心理健康与女性专科中心" : "Mental & Women's Health",
              desc: isZh
                ? "联邦围产期心理健康中心及子宫内膜异位症与盆腔痛专项诊所。"
                : "Perinatal mental health hubs and federal endometriosis & pelvic pain clinics.",
              href: withLocale(locale, hubPath("guide")),
            },
          ].map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
            >
              <div className="relative overflow-hidden bg-slate-100">
                <img
                  src={card.img}
                  alt={card.alt}
                  width={1200}
                  height={900}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-emerald-900 shadow-xs backdrop-blur-xs">
                  {card.badge}
                </span>
              </div>
              <div className="p-4">
                <div className="text-xs font-semibold text-emerald-700">{card.count}</div>
                <h3 className="mt-1 text-base font-bold text-slate-900 group-hover:text-emerald-800">{card.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{card.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Browse All 8 States & Territories */}
      <section id="states">
        <div>
          <h2 className="section-title font-bold text-slate-900">
            {isZh ? "按州或领地浏览诊所" : "Browse by state or territory"}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isZh
              ? "悉尼、墨尔本、布里斯班、珀斯、阿德莱德、堪培拉、霍巴特、达尔文及全部偏远地区全覆盖。"
              : "Dedicated suburb-by-suburb pages for NSW, VIC, QLD, WA, SA, NT, TAS, and ACT."}
          </p>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.values(STATE_META).map((st) => (
            <Link
              key={st.slug}
              href={withLocale(locale, `/${st.slug}`)}
              className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-400 hover:shadow-md"
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">{st.code}</div>
                <div className="mt-0.5 text-base font-bold text-slate-900 group-hover:text-emerald-800">
                  {localizeStateName(st.code, st.name, locale)}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {isZh
                    ? `${(DATASET_STATS.byState[st.code] || 0).toLocaleString()} 家诊所 · ${localizeStateCapital(st.code, st.capital, locale)}`
                    : `${(DATASET_STATS.byState[st.code] || 0).toLocaleString()} listed clinics · ${st.capital}`}
                </div>
              </div>
              <ArrowRight
                className="h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-emerald-700"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>

      {/* Capital-city hubs + national guides & care hubs (SEO landing pages) */}
      <ExploreLinks locale={locale} />

      {/* Top National Suburbs + Nationwide Chinese Hubs */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">{isZh ? "热门城区" : "Popular suburbs"}</h2>
            <Link href={"#states"} className="text-xs font-semibold text-emerald-700 hover:underline">
              {isZh ? "按州浏览 →" : "Browse by state →"}
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {DATASET_STATS.topSuburbs.slice(0, 15).map((sub) => (
              <Link
                key={`${sub.stateSlug}-${sub.suburbSlug}`}
                href={withLocale(locale, `/${sub.stateSlug}/${sub.suburbSlug}`)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs transition hover:border-emerald-400 hover:bg-emerald-50"
              >
                <div className="font-bold text-slate-900">
                  {sub.suburb} <span className="font-semibold text-emerald-700">{sub.state}</span>
                </div>
                <div className="mt-0.5 text-slate-500">{formatSuburbSummaryLine(sub, locale)}</div>
              </Link>
            ))}
          </div>
        </div>

        {/* Nationwide Chinese Community Quick Access */}
        <div className="overflow-hidden rounded-3xl border border-emerald-200 bg-emerald-50/60 shadow-xs">
          <div className="relative overflow-hidden">
            <img
              src="/images/community-australia.jpg"
              alt={
                isZh
                  ? "澳洲阳光桉树街区的社区医疗中心外观与散步的家庭"
                  : "Sunlit Australian neighbourhood medical centre surrounded by eucalyptus trees and local families"
              }
              width={1200}
              height={900}
              loading="lazy"
              className="aspect-[16/8] w-full object-cover"
            />
          </div>
          <div className="p-6">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isZh ? "全澳华人社区" : "Chinese-speaking communities"}</span>
          </div>
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            {isZh ? "热门华人社区诊所" : "Find care in your community"}
          </h2>
          <p className="mt-1.5 text-sm text-slate-700">
            {isZh
              ? "点击任意城区直接查看该区及周边 10 公里内的GP 诊所及收费信息、紧急护理 UCC 与 Medicare MRI，并支持一键下载小红书/微信存图长卡。"
              : "Jump directly to local and nearby (within 10 km) GP clinics, Urgent Care Clinics, and MRI scanners — with one-click shareable PNG cards."}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {NATIONWIDE_CHINESE_HUBS.map((hub) => (
              <Link
                key={`${hub.state}-${hub.slug}`}
                href={withLocale(locale, `/${hub.state}/${hub.slug}`)}
                className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-emerald-500 hover:text-emerald-800"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span className="truncate">{hub.label}</span>
              </Link>
            ))}
          </div>
          </div>
        </div>
      </section>

      {/* Free Tools & Guide Promo */}
      <section className="grid gap-4 md:grid-cols-2">
        <Link
          href={withLocale(locale, "/tools/gap-fee-calculator")}
          className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-emerald-400 hover:shadow-md"
        >
          <Calculator className="h-8 w-8 text-emerald-700" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-emerald-800">
            {isZh ? "2026 澳洲 Medicare 报销与 Gap 差价计算器" : "2026 Medicare Rebate & Gap Fee Calculator"}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {isZh
              ? "一键计算普通 GP (Item 23)、长时问诊 (Item 36)、心理健康计划与儿童牙科 (CDBS) 的真实 Medicare 报销额与全家每年省钱总额。"
              : "Estimate your out-of-pocket gap for MBS Item 23, Item 36, Mental Health plans, and Child Dental (CDBS) and compare possible out-of-pocket costs."}
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
            {isZh ? "打开免费计算器" : "Open free calculator"}{" "}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>

        <Link
          href={withLocale(locale, "/guides/what-is-bulk-billing-australia")}
          className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-emerald-400 hover:shadow-md"
        >
          <BookOpen className="h-8 w-8 text-emerald-700" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-emerald-800">
            {isZh
              ? "2026 澳洲 Bulk Billing 看病与报销全攻略"
              : "2026 Australian Bulk Billing Guide (BBPIP & Gap Fees)"}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {isZh
              ? "一文读懂全额报销与混合收费区别、2025 年 11 月 BBPIP 新政、预约前防踩坑必问清单、免费急诊 UCC 与 MRI 转诊规则。"
              : "Plain-English guide to bulk vs mixed billing, the Nov 2025 BBPIP incentives, questions to ask reception before booking, Urgent Care Clinics, and MRI referrals."}
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
            {isZh ? "阅读 2026 避坑指南" : "Read the 2026 guide"}{" "}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>
      </section>
    </div>
  );
}
