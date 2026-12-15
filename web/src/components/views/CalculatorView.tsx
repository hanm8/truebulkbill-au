import Link from "next/link";
import { GapFeeCalculator } from "@/components/GapFeeCalculator";
import { withLocale, type Locale } from "@/lib/i18n";

export function CalculatorView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";
  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <nav aria-label={isZh ? "面包屑导航" : "Breadcrumb"} className="text-xs font-medium text-slate-500">
        <Link href={withLocale(locale, "/")} className="hover:text-emerald-700 hover:underline">
          {isZh ? "首页" : "Home"}
        </Link>{" "}
        /{" "}
        <span className="text-slate-800">
          {isZh ? "Medicare 报销与 Gap 差价计算器" : "Medicare Gap Fee Calculator"}
        </span>
      </nav>

      <header className="grid items-center gap-6 rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200 sm:p-8 lg:grid-cols-[1.35fr_0.75fr]">
        <div>
          <span className="mb-4 inline-block rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800">
            {isZh ? "Medicare · 费用估算" : "Medicare · Fee estimate"}
          </span>
          <h1 className="hero-title font-extrabold text-slate-900">
            {isZh ? "Medicare 自付差额计算器" : "Medicare gap fee calculator"}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
            {isZh
              ? "有诊所报价时，可在这里算出自付差额。还没有报价，请先询问诊所本次问诊能否免自付。"
              : "Use a quote from your clinic to estimate your out-of-pocket cost. If you don’t have a quote, ask whether the doctor can bulk bill your visit."}
          </p>
        </div>
        <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 lg:block">
          <img
            src="/images/service-gp-consult.jpg"
            alt={isZh ? "澳洲家庭医生与患者面对面咨询" : "Australian GP consulting with a patient"}
            width={1200}
            height={900}
            className="aspect-[4/3] w-full object-cover"
          />
        </div>
      </header>

      <GapFeeCalculator locale={locale} />
    </div>
  );
}
