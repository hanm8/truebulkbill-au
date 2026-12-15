import type { Metadata } from "next";
import { buildAlternates } from "@/lib/i18n";
import { CalculatorView } from "@/components/views/CalculatorView";

export const metadata: Metadata = {
  title: "Medicare gap fee calculator Australia",
  description: "Use your clinic’s fee and expected Medicare rebate to estimate the gap per visit or per year. Find nearby GPs and check bulk billing conditions.",
  alternates: buildAlternates("/tools/gap-fee-calculator"),
};

export default function GapFeeCalculatorPage() {
  return <CalculatorView locale="en" />;
}
