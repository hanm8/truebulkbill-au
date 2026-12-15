import Link from "next/link";
import { Download, Terminal, Code2, ShieldCheck } from "lucide-react";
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
        / <span className="text-slate-800">{isZh ? "免费开源数据、API 与 MCP" : "Open Data, API & MCP"}</span>
      </nav>

      <header className="rounded-3xl bg-white p-6 sm:p-9">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {isZh ? "澳洲卫生部 · Healthdirect 公开数据" : "Australian Department of Health · Healthdirect"}
        </span>
        <h1 className="hero-title mt-3 font-extrabold text-slate-900">
          {isZh
            ? "全澳 Bulk Billing 免费 JSON 数据集、API 与 AI MCP 包"
            : "Free Australian Bulk Billing Dataset, REST API & MCP Server"}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
          {isZh ? (
            <>
              覆盖全澳 8 州/领地 <strong>{DATASET_STATS.totalSuburbs.toLocaleString()}</strong> 个城区的{" "}
              <strong>{DATASET_STATS.totalClinics.toLocaleString()}</strong>{" "}
              家公开名录诊所——已完成邮编/城区匹配、GPS 坐标清洗与标准 JSON 结构化，供开发者与 AI Agent
              免费调用。
            </>
          ) : (
            <>
              All <strong>{DATASET_STATS.totalClinics.toLocaleString()}</strong> geocoded clinics across{" "}
              <strong>{DATASET_STATS.totalSuburbs.toLocaleString()}</strong> suburbs — normalized from
              public Federal Department of Health &amp; Healthdirect feeds with suburb/postcode matching and
              clean JSON schemas.
            </>
          )}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href="/data/clinics.json"
            download="au-bulk-billing-clinics.json"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>
              {isZh
                ? `下载全澳 clinics.json（${DATASET_STATS.totalClinics.toLocaleString()} 家诊所）`
                : `Download clinics.json (${DATASET_STATS.totalClinics.toLocaleString()} clinics)`}
            </span>
          </a>
          <a
            href="/data/stats.json"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-5 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            <Code2 className="h-4 w-4" aria-hidden="true" />
            <span>{isZh ? "查看 stats.json 统计" : "Inspect stats.json"}</span>
          </a>
        </div>
      </header>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-emerald-700">
            <Code2 className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">
              {isZh ? "免费 REST JSON API" : "Free REST JSON API"}
            </h2>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {isZh
              ? "按全澳城区、邮编、GPS 经纬度或诊所品类实时检索，无需 API Key。"
              : "Query verified bulk billing clinics by suburb, postcode, GPS coordinates, or category — zero API key required."}
          </p>
          <pre className="mt-4 overflow-x-auto rounded-2xl bg-slate-50 p-4 text-xs text-emerald-800">
            {`# Search by suburb or postcode (any AU state)
GET /api/clinics?q=hurstville&category=gp&bulkOnly=true
GET /api/clinics?q=box+hill&category=gp&bulkOnly=true

# Search by GPS coordinates (within 5 km)
GET /api/clinics?lat=-33.967&lng=151.103&radiusKm=5

# National & 8-state summary statistics
GET /api/stats`}
          </pre>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-emerald-700">
            <Terminal className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">
              {isZh
                ? "AI Agent 专用 MCP 服务 (au-bulk-billing-mcp)"
                : "AI Agent MCP Server (au-bulk-billing-mcp)"}
            </h2>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {isZh
              ? `零依赖接入 Claude Desktop、Cursor 或 Windsurf，让 AI 助手离线秒查全澳 ${DATASET_STATS.totalClinics.toLocaleString()} 家 Bulk Billing 诊所与 Medicare 报销。`
              : `Give Claude Desktop, Cursor, Windsurf, or any MCP-compatible AI agent instant offline access to all ${DATASET_STATS.totalClinics.toLocaleString()} verified Australian bulk-billing clinics & Medicare rebates.`}
          </p>
          <pre className="mt-4 overflow-x-auto rounded-2xl bg-slate-50 p-4 text-xs text-slate-800">
            {`{
  "mcpServers": {
    "au-bulk-billing": {
      "command": "node",
      "args": ["/path/to/packages/au-bulk-billing-mcp/index.mjs"]
    }
  }
}`}
          </pre>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">
          {isZh
            ? "诊所官网公开抓包增强统计（零第三方目录爬取）"
            : "Official Clinic Website Enrichment Stats (Zero 3rd-Party Directory Scraping)"}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          {isZh
            ? "所有诊所官网链接均来自澳洲联邦卫生部官方名录。我们仅礼貌访问各诊所自己的公开首页与医生团队页，实时核验其公开声明的中文/多语种服务、周末营业时间与 HotDoc/HealthEngine 预约直链。"
            : "Every clinic website URL comes directly from the Australian Government Department of Health registry. We politely fetch each clinic's own public homepage & doctors page to verify advertised languages, weekend hours, and direct HotDoc/HealthEngine/AutoMed booking links."}
        </p>
        {DATASET_STATS.enrichment && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-2xl font-extrabold text-slate-900">
                {DATASET_STATS.enrichment.websitesLiveOk.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                {isZh ? "官网实测可访问 (HTTP 200)" : "Live Clinic Websites Checked"}
              </div>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-4">
              <div className="text-2xl font-extrabold text-emerald-900">
                {DATASET_STATS.enrichment.withDirectBookingUrl.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs text-emerald-800">
                {isZh ? "提取到在线预约直链" : "Direct Online Booking URLs"}
              </div>
            </div>
            <div className="rounded-2xl bg-indigo-50 p-4">
              <div className="text-2xl font-extrabold text-indigo-900">
                {DATASET_STATS.enrichment.withWeekendHours.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs text-indigo-800">
                {isZh ? "官网确认周末/7天营业" : "Verified Weekend / 7-Day Clinics"}
              </div>
            </div>
            <div className="rounded-2xl bg-rose-50 p-4">
              <div className="text-2xl font-extrabold text-rose-900">
                {DATASET_STATS.enrichment.withChineseLanguage.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs text-rose-800">
                {isZh ? "官网明确标注中文/粤语医生" : "Mandarin / Cantonese Confirmed"}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">
          {isZh ? "官方上游数据源清单与归属声明" : "Official Upstream Data Sources & Attribution"}
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th scope="col" className="py-2.5 pr-4">
                  {isZh ? "官方数据集" : "Official Dataset"}
                </th>
                <th scope="col" className="py-2.5 pr-4">
                  {isZh ? "核验数量" : "Verified Records"}
                </th>
                <th scope="col" className="py-2.5">
                  {isZh ? "官方源地址" : "Upstream Registry"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DATASET_STATS.sources.map((src) => (
                <tr key={src.name}>
                  <td className="py-3 pr-4 font-medium text-slate-900">{src.name}</td>
                  <td className="py-3 pr-4 font-semibold text-emerald-700">{src.count.toLocaleString()}</td>
                  <td className="py-3">
                    <a href={src.url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                      {isZh ? "查看来源 ↗" : "Source ↗"}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
