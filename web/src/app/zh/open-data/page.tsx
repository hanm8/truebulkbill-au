import type { Metadata } from "next";
import { DATASET_STATS } from "@/lib/clinics";
import { buildZhAlternates } from "@/lib/i18n";
import { OpenDataView } from "@/components/views/OpenDataView";

export const metadata: Metadata = {
  title: "全澳 Bulk Billing 免费 JSON 数据集、REST API 与 AI MCP 包",
  description: `免费下载全澳 ${DATASET_STATS.totalClinics.toLocaleString()} 家官方 Bulk Billing GP、免费急诊 UCC 与 Medicare MRI/PET 诊所 JSON 数据，免密调用 REST API 与 MCP 服务。`,
  alternates: buildZhAlternates("/open-data"),
};

export default function ZhOpenDataPage() {
  return <OpenDataView locale="zh" />;
}
