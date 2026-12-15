import type { Metadata } from "next";
import { buildAlternates } from "@/lib/i18n";
import { CalculatorView } from "@/components/views/CalculatorView";

export const metadata: Metadata = {
  title: "2026 Medicare Rebate & GP Gap Fee Calculator Australia",
  description:
    "Calculate your out-of-pocket GP gap fee vs Medicare rebate (Item 23, Item 36, Item 44, Mental Health Plan) and see how much switching to a 100% Bulk Billing GP saves your household.",
  alternates: buildAlternates("/tools/gap-fee-calculator"),
};

export default function GapFeeCalculatorPage() {
  return <CalculatorView locale="en" />;
}
