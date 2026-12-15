import type { Metadata } from "next";
import { DATASET_STATS } from "@/lib/clinics";
import { buildZhAlternates } from "@/lib/i18n";
import { OpenDataView } from "@/components/views/OpenDataView";

export const metadata: Metadata = {
  title: "数据来源与诊所核验方式说明",
  description: `了解 TrueBulkBill AU 如何从澳洲联邦卫生部与 Healthdirect 公开名录整理全澳 ${DATASET_STATS.totalClinics.toLocaleString()} 家 Bulk Billing GP、免费急诊与 MRI 诊所信息。`,
  alternates: buildZhAlternates("/open-data"),
};

export default function ZhOpenDataPage() {
  return <OpenDataView locale="zh" />;
}
