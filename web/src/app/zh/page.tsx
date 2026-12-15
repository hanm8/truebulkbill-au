import type { Metadata } from "next";
import { DATASET_STATS } from "@/lib/clinics";
import { buildZhAlternates } from "@/lib/i18n";
import { HomeView } from "@/components/views/HomeView";

export const metadata: Metadata = {
  title: `澳洲 Bulk Billing 家庭医生与 GP 收费查询 — ${DATASET_STATS.totalClinics.toLocaleString()} 家公开名录诊所`,
  description: `独立查询全澳 8 州/领地 ${DATASET_STATS.totalSuburbs.toLocaleString()} 个城区：查询 ${DATASET_STATS.byCategory.gp?.toLocaleString()} 家 GP 诊所、${DATASET_STATS.byCategory["urgent-care"]} 家 Medicare 免费急诊 UCC 与 MRI/PET 影像点。`,
  keywords: [
    "澳洲 bulk billing gp",
    "墨尔本 免费家庭医生",
    "悉尼 bulk billing 医生",
    "box hill bulk billing gp",
    "hurstville 免费gp",
    "sunnybank bulk billing",
    "澳洲 medicare 免费急诊",
    "澳洲 免费 mri",
  ],
  alternates: buildZhAlternates("/"),
  openGraph: {
    locale: "zh_CN",
    title: "全澳洲 GP 与诊所收费信息 — 独立诊所目录",
    description:
      "基于澳洲卫生部与 Healthdirect 公开数据，查询全澳 GP、Medicare 紧急护理 UCC、MRI 影像与就诊费用信息，预约前请确认自付费用，零广告零留资。",
  },
};

export default function ZhHomePage() {
  return <HomeView locale="zh" />;
}
