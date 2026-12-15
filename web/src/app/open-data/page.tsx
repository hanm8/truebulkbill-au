import type { Metadata } from "next";
import { DATASET_STATS } from "@/lib/clinics";
import { buildAlternates } from "@/lib/i18n";
import { OpenDataView } from "@/components/views/OpenDataView";

export const metadata: Metadata = {
  title: "Data Sources & Verification Methodology",
  description: `How TrueBulkBill AU compiles and checks ${DATASET_STATS.totalClinics.toLocaleString()} Australian Bulk Billing GPs, Urgent Care Clinics, and Medicare MRI/PET locations from public Dept of Health & Healthdirect data.`,
  alternates: buildAlternates("/open-data"),
};

export default function OpenDataPage() {
  return <OpenDataView locale="en" />;
}
