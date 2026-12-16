import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { DATASET_STATS } from "@/lib/clinics";
import { withLocale, type Locale } from "@/lib/i18n";

export function PrivacyView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";

  return (
    <div className="mx-auto max-w-4xl space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <nav aria-label={isZh ? "面包屑导航" : "Breadcrumb"} className="text-xs font-medium text-slate-500">
        <Link href={withLocale(locale, "/")} className="hover:text-emerald-700 hover:underline">
          {isZh ? "首页" : "Home"}
        </Link>{" "}
        / <span className="text-slate-800">{isZh ? "隐私政策" : "Privacy Policy"}</span>
      </nav>

      <header className="rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {isZh ? `隐私最小化原则 · 更新于 ${DATASET_STATS.dataDate}` : `Privacy-first · Updated ${DATASET_STATS.dataDate}`}
        </span>
        <h1 className="hero-title mt-3 font-extrabold text-slate-900">
          {isZh ? "隐私政策（Privacy Policy）" : "Privacy Policy"}
        </h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          {isZh
            ? "TrueBulkBill AU 无需注册账号、不收集 Medicare 卡号或病历信息，也不向第三方中介出售个人联系信息。"
            : "TrueBulkBill AU requires no user account, never asks for your Medicare number or medical history, and never sells lead forms or personal data."}
        </p>
      </header>

      <article className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-xs sm:p-8">
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isZh ? "1. 我们不收集哪些敏感信息" : "1. Sensitive information we do NOT collect"}
          </h2>
          <p>
            {isZh
              ? "我们不要求您注册、登录或填写姓名、手机号、电子邮箱、Medicare 卡号、私人医保号或任何个人健康症状/病历信息。请勿填写任何可识别个人身份的信息（如姓名、电话或详细病情）。"
              : "We do not require accounts, email addresses, phone numbers, names, Medicare card numbers, private health fund details, or medical records. Please do not enter any personal health details or identifying information."}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isZh ? "2. 您主动使用功能时处理的数据" : "2. Information processed when you use site features"}
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>{isZh ? "“定位附近 (Near me)” GPS 定位：" : '"Near me" GPS location:'}</strong>{" "}
              {isZh
                ? "仅在您主动点击定位按钮并授权浏览器权限后获取临时经纬度，用于实时向本站 API 查询附近 20 公里内的诊所距离排序。打开诊所后，当前标签页仅在内存中保留一次返回所需的搜索条件与结果，最多 10 分钟。不会将精确位置写入浏览器存储或用户档案。"
                : "Requested only when you explicitly click the location button and grant browser permission. Coordinates are sent to our search API solely to calculate distances to nearby clinics and are not stored as a user profile. When opening a clinic, this tab holds the last search and results in memory for one return trip, for up to ten minutes. We do not write your location to browser storage."}
            </li>
            <li>
              <strong>{isZh ? "诊所收费更新" : "Clinic billing updates"}</strong>{" "}
              {isZh
                ? "仅授权工作人员可使用专属链接。收费规则、备注和提交时间存入私有存储，供目录团队核实。审核后仅公开收费信息、审核过的摘要和确认日期。备注和邀请链接不公开，该页面不使用 PostHog。请勿填写患者资料或个人联系方式。"
                : "Authorised practice staff can use a private invitation. We store the policy, note and submission time privately for review. We publish only reviewed billing information, the approved summary and confirmation dates. Notes and invitation links stay private. The form uses no PostHog analytics. Do not include patient details or personal contact information."}
            </li>
            <li>
              <strong>{isZh ? "以往提交的费用反馈" : "Previous fee reports"}</strong>{" "}
              {isZh
                ? "页面暂时关闭了费用反馈功能。此前提交的信息可能包括诊所 ID、是否全额报销/自付金额、就诊类型（普通成人/优惠卡/儿童）、是否支持中文、可选简短备注及提交时间，目前不会在诊所页面展示。"
                : "Fee reporting is paused. Past submissions may include the clinic ID, billing outcome/gap amount, patient category, language flag, optional note, and timestamp. These reports are hidden on clinic pages."}
            </li>
            <li>
              <strong>{isZh ? "基础服务器运行日志：" : "Standard hosting & security logs:"}</strong>{" "}
              {isZh
                ? "托管基础设施可能会短期记录标准 HTTP 请求元数据（如 IP、浏览器 User-Agent、访问路径与报错日志），仅用于防止恶意爬虫攻击、保障站点安全与排查故障。"
                : "Our web host may retain standard short-term HTTP request logs (such as IP address, user agent, requested URL, and error traces) strictly for abuse prevention, reliability, and security."}
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isZh ? "3. 第三方地图与外部链接服务" : "3. Third-party maps & external services"}
          </h2>
          <p>
            {isZh
              ? "当您浏览或点击加载交互地图时，浏览器会直接向 OpenStreetMap 瓦片服务器或 Google Maps（如已启用）发起地图加载请求，这些第三方服务商将按其各自的隐私政策处理您的浏览器请求与 IP 地址。点击诊所官网或 HotDoc / HealthEngine 预约按钮同样受对应第三方网站隐私政策约束。"
              : "When you view or click to load an interactive map, your browser connects directly to OpenStreetMap tile servers or Google Maps (when enabled), which are governed by their respective privacy policies. External clinic websites and booking platforms (HotDoc, HealthEngine, AutoMed) operate under their own privacy policies."}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">{isZh ? "网站使用统计" : "Directory analytics"}</h2>
          <p>{isZh
            ? "我们使用美国托管的 PostHog 了解搜索和联系诊所的流程。本站服务器只转发随机会话编号、页面类型、语言、设备类别、来源类别、粗略的结果数量和操作（如查看卡片、点击预约、尝试拨号和提交反馈）。我们只记录页面是否有过操作，不记录按键或点击位置。接口查询按调用方式、粗略客户端类型和结果状态单独计数。测试人员可在本机保存停用统计的设置。不转发访客 IP、诊所名称、搜索内容、位置、反馈内容或完整网址。无录屏或统计 Cookie。当前标签页临时保存随机编号、最后活动时间和来源类别，闲置 30 分钟后再次访问时更新编号。可开启浏览器 GPC 或 DNT 退出。"
            : "We use US-hosted PostHog to improve directory navigation. Our server forwards a random session ID, page type, language, device and referral categories, grouped result counts and actions such as viewing cards, clicking booking or call links and submitting feedback. We record a first interaction without recording keys or tap positions. We count API searches separately by access method, broad client type and outcome. Testers can store an opt-out preference locally. We omit visitor IP addresses, clinic names, searches, locations, feedback contents and full URLs from analytics. We use no analytics cookies or session recordings. This tab temporarily stores the random ID, last activity time and broad source categories. The ID renews after 30 minutes of inactivity. We respect Global Privacy Control and Do Not Track."}</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isZh ? "4. 数据准确性免责与变更" : "4. Accuracy notice & policy updates"}
          </h2>
          <p>
            {isZh ? (
              <>
                请注意：本站公开诊所目录可能包含误差或过期信息，详细免责条款请参阅{" "}
                <Link href={withLocale(locale, "/terms")} className="font-semibold text-emerald-700 underline">
                  使用条款与免责声明
                </Link>
                。我们可能随功能更新或澳大利亚隐私原则（Australian Privacy Principles）要求修订本隐私政策，最新版本将直接公示于本页。
              </>
            ) : (
              <>
                Directory listings may contain errors or become outdated; please also read our{" "}
                <Link href={withLocale(locale, "/terms")} className="font-semibold text-emerald-700 underline">
                  Terms &amp; Conditions and Accuracy Disclaimer
                </Link>
                . We may update this Privacy Policy as features evolve or to align with the Australian Privacy
                Principles (APPs), with the latest effective date shown above.
              </>
            )}
          </p>
        </section>
      </article>
    </div>
  );
}
