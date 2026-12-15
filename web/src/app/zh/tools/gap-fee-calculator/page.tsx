import type { Metadata } from "next";
import { buildZhAlternates } from "@/lib/i18n";
import { CalculatorView } from "@/components/views/CalculatorView";

export const metadata: Metadata = {
  title: "2026 澳洲 Medicare 报销与 GP 自付 Gap Fee 计算器",
  description:
    "计算澳洲看 GP（Item 23/36/44）、心理健康计划与心理咨询的 Medicare 报销额度与自付差价，评估改去 100% Bulk Billing 诊所一年可省多少钱。",
  alternates: buildZhAlternates("/tools/gap-fee-calculator"),
};

export default function ZhGapFeeCalculatorPage() {
  return <CalculatorView locale="zh" />;
}
