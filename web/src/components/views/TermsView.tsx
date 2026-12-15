import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { DATASET_STATS } from "@/lib/clinics";
import { withLocale, type Locale } from "@/lib/i18n";

export function TermsView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";

  return (
    <div className="mx-auto max-w-4xl space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <nav aria-label={isZh ? "面包屑导航" : "Breadcrumb"} className="text-xs font-medium text-slate-500">
        <Link href={withLocale(locale, "/")} className="hover:text-emerald-700 hover:underline">
          {isZh ? "首页" : "Home"}
        </Link>{" "}
        / <span className="text-slate-800">{isZh ? "使用条款与免责声明" : "Terms & Conditions"}</span>
      </nav>

      <header className="rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200 sm:p-8">
        <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900 ring-1 ring-amber-200">
          {isZh ? `生效与更新日期：${DATASET_STATS.dataDate}` : `Last updated: ${DATASET_STATS.dataDate}`}
        </span>
        <h1 className="hero-title mt-3 font-extrabold text-slate-900">
          {isZh ? "使用条款、数据准确性提示与免责声明" : "Terms & Conditions & Accuracy Disclaimer"}
        </h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          {isZh
            ? "访问或使用 TrueBulkBill AU（含中英文网页与免费查询工具），即表示您已阅读并同意以下条款。"
            : "By accessing or using TrueBulkBill AU (including our English and Chinese directory pages and gap fee calculator), you agree to these terms."}
        </p>
      </header>

      <div
        role="note"
        className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
        <div className="space-y-1.5">
          <p className="font-bold">
            {isZh
              ? "重要提示：本站信息可能存在误差、遗漏或滞后，请务必在就诊前直接向诊所核实"
              : "Important notice: Information on this site may contain errors, omissions, or outdated details"}
          </p>
          <p className="leading-relaxed">
            {isZh
              ? "澳洲诊所的 Bulk Billing 全额报销政策、自付差价（Gap Fee）、医生排班、语种（普通话/粤语）、周末营业时间、是否接收新病人及预约链接随时可能变更而无事先通知。本站由自动化程序汇总公开数据，无法保证 100% 实时准确。预约或前往就诊前，请务必致电诊所或查看诊所官网再次确认费用与报销资格。"
              : "Clinic bulk billing policies, out-of-pocket gap fees, doctor availability, languages spoken, weekend opening hours, new-patient status, and booking links can change at any time without notice. Because this directory combines public datasets and automated website checks, listings may contain errors or become out of date. Always confirm fees, Medicare eligibility, and opening hours directly with the clinic before booking or attending."}
          </p>
        </div>
      </div>

      <article className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-xs sm:p-8">
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isZh ? "1. 独立非政府声明" : "1. Independent service — not a government website"}
          </h2>
          <p>
            {isZh
              ? "TrueBulkBill AU 是一个独立运营的免费信息查询工具，与澳洲联邦政府、澳洲卫生部（Department of Health and Aged Care）、Medicare、Services Australia、Healthdirect Australia 或任何医疗机构/预约平台（如 HotDoc、HealthEngine）均无官方隶属、授权或背书关系。"
              : "TrueBulkBill AU is an independent, free public directory. It is not operated by, affiliated with, or endorsed by the Australian Government, the Department of Health and Aged Care, Medicare, Services Australia, Healthdirect Australia, or any clinic or booking platform (such as HotDoc or HealthEngine)."}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isZh ? "2. 不构成医疗、临床或财务建议" : "2. Not medical, clinical, or financial advice"}
          </h2>
          <p>
            {isZh ? (
              <>
                本站展示的诊所目录、Medicare MBS 报销计算器及科普内容仅供一般性信息参考，不构成任何医疗诊断、分诊建议、保险或财务建议。如在澳大利亚遇危及生命的紧急情况，请立即拨打{" "}
                <strong>000</strong> 呼叫救护车或前往最近的公立医院急诊科（Emergency Department）。
              </>
            ) : (
              <>
                All directory listings, Medicare MBS rebate estimates, calculators, and guides on this website are
                provided for general informational purposes only and do not constitute medical, clinical, triage,
                insurance, or financial advice. In a life-threatening emergency in Australia, call{" "}
                <strong>000</strong> immediately or go to the nearest hospital Emergency Department.
              </>
            )}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isZh ? "3. 数据来源、自动化核查与误差风险" : "3. Data sources, automated checks & possible errors"}
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              {isZh
                ? "网站会独立核对政府名录和诊所网站。只有诊所授权人员提交并经我们核实后，才标注「诊所官方确认」。标记自提交起最长有效 90 天，仅表示诊所确认所列政策，不代表政府认证。不同医生、时段或服务的实际收费可能不同。"
                : "We independently compare government listings with clinic websites. The dated Official clinic update label means an authorised practice representative submitted the policy and we reviewed it. It lasts up to 90 days after submission and implies no government endorsement. Fees can vary by doctor, time or service."}
            </li>
            <li>
              {isZh
                ? "基础诊所列表同步自澳洲卫生部及 Healthdirect 公开数据集（最近同步日期见各页面标注），可能存在上游数据延迟、地址/坐标偏差或已停业诊所尚未移除的情况。"
                : "Core clinic listings are compiled from public Australian Department of Health and Healthdirect datasets (sync date shown on site). Upstream records may lag behind clinic closures, relocations, or policy changes."}
            </li>
            <li>
              {isZh
                ? "“中文/粤语医生”、“周末营业”及“在线预约直链”标签由自动化脚本定期扫描各诊所公开网页自动提取，可能出现漏检、误检或网页改版导致失效。"
                : "Signals such as Mandarin/Cantonese availability, weekend opening hours, and direct booking links are automatically extracted from clinics' own public websites and may be incomplete, inaccurate, or outdated."}
            </li>
            <li>
              {isZh
                ? "Medicare 报销计算器采用常见 MBS 项目的参考费率，实际报销金额以 Services Australia 及 MBS Online 当日最新标准为准。"
                : "The Medicare Gap Fee Calculator provides indicative estimates only. Exact rebates depend on current MBS schedule items, provider billing codes, and your individual Medicare eligibility."}
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isZh ? "4. 责任限制" : "4. Limitation of liability"}
          </h2>
          <p>
            {isZh
              ? "在澳大利亚消费者法（Australian Consumer Law）允许的最大范围内，本站按“现状（as is）”免费提供服务，不对因依赖本站信息而产生的任何自付医疗费用、往返交通支出、预约延误或间接损失承担责任。"
              : 'To the maximum extent permitted by Australian law (including the Australian Consumer Law), this website and its data are provided "as is" without warranties of accuracy, completeness, or uninterrupted availability. TrueBulkBill AU is not liable for any out-of-pocket medical fees, travel costs, missed appointments, or losses arising from reliance on directory information.'}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isZh ? "5. 第三方外链与纠错更新" : "5. Third-party links & correction requests"}
          </h2>
          <p>
            {isZh
              ? "点击诊所官网、HotDoc、HealthEngine 或 Google Maps 将离开本站，第三方网站的内容与隐私政策由其自行负责。诊所可通过专属邀请更新收费信息，也请同步更正 Healthdirect / NHSD 档案。"
              : "Links to clinic websites, HotDoc, HealthEngine, AutoMed, and Google Maps lead to independent third-party sites whose content and privacy practices we do not control. Clinics wishing to update their primary listing should also update their official Healthdirect / NHSD profile so upstream public records stay accurate."}
          </p>
        </section>
      </article>
    </div>
  );
}
