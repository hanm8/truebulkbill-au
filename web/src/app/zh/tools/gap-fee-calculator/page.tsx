import type { Metadata } from "next";
import { buildZhAlternates } from "@/lib/i18n";
import { CalculatorView } from "@/components/views/CalculatorView";

export const metadata: Metadata = {
  title: "Medicare 自付差额计算器",
  description: "输入诊所提供的收费和预计报销额，估算单次或全年自付差额。按距离查找附近诊所并核对免自付条件。",
  alternates: buildZhAlternates("/tools/gap-fee-calculator"),
};

export default function ZhGapFeeCalculatorPage() {
  return <CalculatorView locale="zh" />;
}
