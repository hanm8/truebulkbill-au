import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { withLocale, type Locale } from "@/lib/i18n";
import { VisitQuote } from "./VisitQuote";

export function GapFeeCalculator({ locale = "en" }: { locale?: Locale }) {
  const zh = locale === "zh";
  return (
    <div className="space-y-6">
      <VisitQuote locale={locale} />
      <nav className="flex flex-wrap items-center gap-5">
        <Link
          href={withLocale(locale, "/#finder")}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-800"
        >
          {zh ? "找附近的家庭医生" : "Find a GP near me"} <ArrowRight size={16} aria-hidden />
        </Link>
        <Link
          href={withLocale(locale, "/guides/who-is-eligible-for-bulk-billing")}
          className="font-semibold text-emerald-800 underline"
        >
          {zh ? "查看免自付条件" : "Check bulk billing eligibility"}
        </Link>
      </nav>
    </div>
  );
}
