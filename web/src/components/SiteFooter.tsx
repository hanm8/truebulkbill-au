"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { STATE_META } from "@/lib/states";
import { CITY_META, CITY_SLUGS, HUB_PAGES, cityPath } from "@/lib/cities";
import DATASET_STATS from "@/data/stats.json";
import { localizeStateName, withLocale, type Locale } from "@/lib/i18n";

export function SiteFooter({ counts }: { counts: Record<string, number> }) {
  const pathname = usePathname() || "/";
  const locale: Locale = pathname === "/zh" || pathname.startsWith("/zh/") ? "zh" : "en";
  const isZh = locale === "zh";

  if (pathname === "/practice") {
    return (
      <footer className="flex justify-center gap-5 py-6 text-sm text-emerald-900">
        <a href="/privacy" target="_blank" rel="noreferrer">Privacy</a>
        <a href="/terms" target="_blank" rel="noreferrer">Terms of use</a>
      </footer>
    );
  }

  return (
    <footer lang={isZh ? "zh-Hans-AU" : "en-AU"} className="site-footer">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-base font-bold text-slate-900">
              {isZh ? "TrueBulkBill AU · 澳洲诊所名录" : "TrueBulkBill AU"}
            </p>
            <p className="mt-2 text-sm text-slate-600">
              {isZh
                ? "独立的澳洲诊所查询服务，免费使用，无需注册。诊所信息来自公开名录，实际费用请向诊所确认。"
                : "An independent Australian clinic directory. Search for free, without an account. Listings combine public sources with updates reviewed by our team. Confirm fees with the clinic."}
            </p>
            <p className="mt-3 text-xs text-slate-500">
              {isZh
                ? `数据同步日期：${DATASET_STATS.dataDate}，源自澳洲联邦卫生部 (health.gov.au) 与 Healthdirect 公开数据。独立公益项目，与澳洲政府、Medicare 或 Services Australia 无隶属关系；就诊前请务必向诊所确认报销资格。`
                : `Data synced ${DATASET_STATS.dataDate} from public Australian Department of Health & Healthdirect datasets. Independent project — not affiliated with Medicare, Services Australia, or the Australian Government. Always confirm eligibility with the clinic before your visit.`}
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">
              {isZh ? "按全澳 8 州/领地浏览" : "Browse All 8 States & Territories"}
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-sm text-slate-600">
              {Object.values(STATE_META).map((st) => (
                <li key={st.slug}>
                  <Link
                    href={withLocale(locale, `/${st.slug}`)}
                    className="hover:text-emerald-700 hover:underline"
                  >
                    {localizeStateName(st.code, st.name, locale)} (
                    {counts[st.code] ?? 0})
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">
              {isZh ? "实用工具与热门城区" : "Tools & Major Hubs"}
            </p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link
                  href={withLocale(locale, "/tools/gap-fee-calculator")}
                  className="hover:text-emerald-700 hover:underline"
                >
                  {isZh ? "2026 Medicare 报销与自付差价计算器" : "2026 Medicare Rebate & Gap Fee Calculator"}
                </Link>
              </li>
              <li>
                <Link
                  href={withLocale(locale, "/nsw/sydney")}
                  className="hover:text-emerald-700 hover:underline"
                >
                  {isZh
                    ? "悉尼 Sydney CBD & Hurstville / Parramatta"
                    : "Sydney NSW 2000 Bulk Billing Clinics"}
                </Link>
              </li>
              <li>
                <Link
                  href={withLocale(locale, "/vic/box-hill")}
                  className="hover:text-emerald-700 hover:underline"
                >
                  {isZh ? "墨尔本 Box Hill 博士山 / Melbourne CBD" : "Box Hill VIC 3128 Bulk Billing Clinics"}
                </Link>
              </li>
              <li>
                <Link
                  href={withLocale(locale, "/qld/sunnybank")}
                  className="hover:text-emerald-700 hover:underline"
                >
                  {isZh ? "布里斯班 Sunnybank / Brisbane City" : "Sunnybank QLD 4109 Bulk Billing Clinics"}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">
              {isZh ? "首府城市与指南" : "Major Cities & Guides"}
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-sm text-slate-600">
              {CITY_SLUGS.map((slug) => (
                <li key={slug}>
                  <Link
                    href={withLocale(locale, cityPath(slug))}
                    className="hover:text-emerald-700 hover:underline"
                  >
                    {isZh ? CITY_META[slug].nameZh : CITY_META[slug].name}
                  </Link>
                </li>
              ))}
            </ul>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {HUB_PAGES.map((hub) => (
                <li key={hub.key}>
                  <Link href={withLocale(locale, hub.path)} className="hover:text-emerald-700 hover:underline">
                    {isZh ? hub.zh : hub.en}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 pt-6 text-xs text-slate-500">
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 font-semibold text-slate-700">
            <Link href={withLocale(locale, "/terms")} className="hover:text-emerald-700 hover:underline">
              {isZh ? "使用条款与免责声明 (T&C)" : "Terms & Conditions (Accuracy Disclaimer)"}
            </Link>
            <Link href={withLocale(locale, "/privacy")} className="hover:text-emerald-700 hover:underline">
              {isZh ? "隐私政策 (Privacy Policy)" : "Privacy Policy"}
            </Link>
          </div>
          {isZh ? (
            <>
              <strong>误差提示：</strong>本站为独立免费目录，非政府网站，内容可能存在误差、遗漏或滞后，就诊前请务必向诊所确认费用与报销资格。本站不构成医疗建议，紧急情况请立即拨打{" "}
              <strong>000</strong>。公开数据源：{" "}
              <a
                href="https://www.health.gov.au/bulk-billing"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                health.gov.au/bulk-billing
              </a>{" "}
              与{" "}
              <a
                href="https://www.health.gov.au/find-a-medicare-ucc"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                health.gov.au/find-a-medicare-ucc
              </a>
              。
            </>
          ) : (
            <>
              <strong>Accuracy notice:</strong> Listings may contain errors, omissions, or outdated billing details —
              always confirm fees and eligibility directly with the clinic. Independent directory, not a government
              website, and not medical advice. In an emergency in Australia, call <strong>000</strong> immediately.
              Public source datasets:{" "}
              <a
                href="https://www.health.gov.au/bulk-billing"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                health.gov.au/bulk-billing
              </a>{" "}
              &amp;{" "}
              <a
                href="https://www.health.gov.au/find-a-medicare-ucc"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                health.gov.au/find-a-medicare-ucc
              </a>
              .
            </>
          )}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          {isZh ? "城区邮编和坐标经本网站汇总和取整，仅供查询。" : "Locality names, postcodes and coordinates are grouped and rounded for search. "}
          {isZh ? "大墨尔本诊所名录经以下数据筛选和补充 " : "Greater Melbourne listings are filtered and supplemented using "}
          <a className="underline" href="https://researchdata.edu.au/national-healthdirect-health-facilities/3425583">National HealthDirect Health Facilities</a>
          {" "}by G. Butcher and N. Mciver, © Commonwealth of Australia (Geoscience Australia) 2025, and{" "}
          <a className="underline" href="https://geo.abs.gov.au/arcgis/rest/services/ASGS2021/GCCSA/MapServer">ABS ASGS 2021 GCCSA boundaries</a>
          {" "}under <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.{" "}
          Incorporates or developed using{" "}
          <a href="https://data.gov.au/data/dataset/geocoded-national-address-file-g-naf" className="underline">G-NAF</a>
          {" "}© Geoscape Australia licensed by the Commonwealth of Australia under the{" "}
          <a href="https://data.gov.au/data/dataset/geocoded-national-address-file-g-naf/resource/09f74802-08b1-4214-a6ea-3591b2753d30" className="underline">Open Geo-coded National Address File (G-NAF) End User Licence Agreement</a>.
          {" "}{isZh ? "数据不提供担保。请勿将其用于未经核实的邮寄地址。" : "Provided without warranty. Verify mailing addresses independently."}
        </p>
      </div>
    </footer>
  );
}
