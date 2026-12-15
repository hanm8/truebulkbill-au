import Link from "next/link";
import { ShieldCheck, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import { DATASET_STATS } from "@/lib/clinics";
import { withLocale, type Locale } from "@/lib/i18n";

export function OpenDataView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";

  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <nav aria-label={isZh ? "面包屑导航" : "Breadcrumb"} className="text-xs font-medium text-slate-500">
        <Link href={withLocale(locale, "/")} className="hover:text-emerald-700 hover:underline">
          {isZh ? "首页" : "Home"}
        </Link>{" "}
        / <span className="text-slate-800">{isZh ? "数据来源与核验说明" : "Data sources & methodology"}</span>
      </nav>

      <header className="rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200 sm:p-9">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {isZh ? "独立免费目录 · 公开数据溯源" : "Independent directory · Public data provenance"}
        </span>
        <h1 className="hero-title mt-3 font-extrabold text-slate-900">
          {isZh ? "我们的数据来自哪里、如何核验" : "How we source and check clinic listings"}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
          {isZh ? (
            <>
              TrueBulkBill AU 覆盖全澳 8 州/领地 <strong>{DATASET_STATS.totalSuburbs.toLocaleString()}</strong> 个城区的{" "}
              <strong>{DATASET_STATS.totalClinics.toLocaleString()}</strong>{" "}
              家诊所。所有基础名录均同步自澳洲联邦卫生部与 Healthdirect 的公开数据，并辅以各诊所官网核查与社区就诊者匿名反馈。本站为独立公益查询工具，与澳洲政府或
              Medicare 无隶属关系。
            </>
          ) : (
            <>
              TrueBulkBill AU indexes <strong>{DATASET_STATS.totalClinics.toLocaleString()}</strong> Australian clinics
              across <strong>{DATASET_STATS.totalSuburbs.toLocaleString()}</strong> suburbs. Core clinic records are
              sourced from public Australian Department of Health and Healthdirect datasets, supplemented by automated
              checks of clinics&apos; own websites and anonymous patient fee check-ins. We are an independent directory,
              not affiliated with Medicare or the Australian Government.
            </>
          )}
        </p>
      </header>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">
          {isZh ? "诊所官网公开核查统计" : "Clinic website checks"}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          {isZh
            ? "所有诊所官网地址均来自澳洲卫生部公开名录。我们定期访问各诊所自己的公开网页，自动提取诊所明确标注的中文/粤语服务、周末营业时间与在线预约链接（不爬取第三方预约平台目录）。"
            : "Every clinic website URL comes directly from public Department of Health listings. We check each clinic's own public website to surface advertised languages, weekend opening hours, and direct booking links."}
        </p>
        {DATASET_STATS.enrichment && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-2xl font-extrabold text-slate-900">
                {DATASET_STATS.enrichment.websitesLiveOk.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                {isZh ? "官网实测可访问" : "Clinic websites checked"}
              </div>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-4">
              <div className="text-2xl font-extrabold text-emerald-900">
                {DATASET_STATS.enrichment.withDirectBookingUrl.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs text-emerald-800">
                {isZh ? "含在线预约直链" : "Direct booking links"}
              </div>
            </div>
            <div className="rounded-2xl bg-indigo-50 p-4">
              <div className="text-2xl font-extrabold text-indigo-900">
                {DATASET_STATS.enrichment.withWeekendHours.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs text-indigo-800">
                {isZh ? "官网标注周末/7天营业" : "Weekend / 7-day hours listed"}
              </div>
            </div>
            <div className="rounded-2xl bg-rose-50 p-4">
              <div className="text-2xl font-extrabold text-rose-900">
                {DATASET_STATS.enrichment.withChineseLanguage.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs text-rose-800">
                {isZh ? "官网标注中文/粤语医生" : "Mandarin / Cantonese listed"}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">
          {isZh ? "上游公开数据源清单" : "Public upstream data sources"}
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th className="py-2.5 pr-4">{isZh ? "公开数据集" : "Public dataset"}</th>
                <th className="py-2.5 pr-4">{isZh ? "收录诊所数" : "Clinics listed"}</th>
                <th className="py-2.5">{isZh ? "上游来源网址" : "Upstream source"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DATASET_STATS.sources.map((src) => (
                <tr key={src.name}>
                  <td className="py-3 pr-4 font-medium text-slate-900">{src.name}</td>
                  <td className="py-3 pr-4 font-semibold text-emerald-700">{src.count.toLocaleString()}</td>
                  <td className="py-3">
                    <a href={src.url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                      {src.url}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-6 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-5 w-5 text-amber-700" aria-hidden="true" />
            <span>{isZh ? "信息可能存在误差或变更" : "Listings may contain errors or change"}</span>
          </div>
          <p className="mt-2 leading-relaxed">
            {isZh
              ? "诊所的 Bulk Billing 报销范围、自付差价（Gap Fee）、周末排班与中文医生坐诊时间可能随时变动而未同步到公开名录。就诊前请务必致电诊所或查看诊所官网确认。"
              : "Clinic bulk billing policies, gap fees, weekend hours, and doctor language availability can change without notice. Always confirm fees and eligibility directly with the clinic before booking."}
          </p>
          <Link
            href={withLocale(locale, "/terms")}
            className="mt-3 inline-flex items-center gap-1 font-semibold text-amber-900 underline"
          >
            {isZh ? "阅读完整使用条款与免责声明" : "Read Terms & Accuracy Disclaimer"}{" "}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 text-sm text-slate-800">
          <div className="flex items-center gap-2 font-bold text-emerald-950">
            <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <span>{isZh ? "发现收费或信息有误？" : "Spotted an outdated fee or clinic detail?"}</span>
          </div>
          <p className="mt-2 leading-relaxed">
            {isZh
              ? "您可以直接在对应诊所详情页匿名提交“费用核验打卡”，帮助同城居民避坑；如您是诊所管理者，请同步在 Healthdirect / NHSD 更新官方档案，我们下次同步会自动更新。"
              : "Use the anonymous fee check-in on any clinic's detail page to share what you paid. Clinic managers should also keep their Healthdirect / NHSD record up to date so future syncs reflect changes automatically."}
          </p>
          <Link
            href={withLocale(locale, "/#finder")}
            className="mt-3 inline-flex items-center gap-1 font-semibold text-emerald-800 underline"
          >
            {isZh ? "返回查找诊所" : "Search clinics"}{" "}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
