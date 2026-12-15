import type { Metadata } from "next";
import { buildAlternates } from "@/lib/i18n";
import { TermsView } from "@/components/views/TermsView";

export const metadata: Metadata = {
  title: "Terms & Conditions and Accuracy Disclaimer",
  description:
    "Terms of use and data accuracy notice for TrueBulkBill AU. Independent Australian clinic directory — listings may contain errors or change without notice.",
  alternates: buildAlternates("/terms"),
};

export default function TermsPage() {
  return <TermsView locale="en" />;
}
