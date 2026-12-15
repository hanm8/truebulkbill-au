import type { Metadata } from "next";
import { DATASET_STATS } from "@/lib/clinics";
import { buildAlternates } from "@/lib/i18n";
import { OpenDataView } from "@/components/views/OpenDataView";

export const metadata: Metadata = {
  title: "Free Australian Bulk Billing Open Data, JSON API & MCP Server",
  description: `Download ${DATASET_STATS.totalClinics.toLocaleString()} official Australian Bulk Billing GPs, Urgent Care Clinics, and Medicare MRI/PET locations as clean JSON, query the free REST API, or use the open-source MCP package.`,
  alternates: buildAlternates("/open-data"),
};

export default function OpenDataPage() {
  return <OpenDataView locale="en" />;
}
