import type { Metadata } from "next";
import { buildAlternates } from "@/lib/i18n";
import { PrivacyView } from "@/components/views/PrivacyView";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy for TrueBulkBill AU. No user accounts, no Medicare numbers collected, optional local GPS distance lookup, and anonymous gap-fee check-ins.",
  alternates: buildAlternates("/privacy"),
};

export default function PrivacyPage() {
  return <PrivacyView locale="en" />;
}
