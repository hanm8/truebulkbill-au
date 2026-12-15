import type { Metadata } from "next";
import { DATASET_STATS } from "@/lib/clinics";
import { buildZhAlternates } from "@/lib/i18n";
import { HomeView } from "@/components/views/HomeView";

export const metadata: Metadata = {
  title: `全澳洲 Bulk Billing 免费家庭医生 GP 查询 — ${DATASET_STATS.totalClinics.toLocaleString()} 家公开名录诊所`,
  description: `独立免费查询全澳 8 州/领地 ${DATASET_STATS.totalSuburbs.toLocaleString()} 个城区：基于澳洲卫生部与 Healthdirect 公开数据，一键查 ${DATASET_STATS.byCategory.gp?.toLocaleString()} 家 100% Bulk Billing GP、${DATASET_STATS.byCategory["urgent-care"]} 家 Medicare 免费急诊 UCC 与 MRI/PET 影像点。`,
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
    title: "全澳洲 Bulk Billing 免费看病查询 — 独立免费诊所目录",
    description:
      "基于澳洲卫生部与 Healthdirect 公开数据，一键查全澳 8 州 100% 免费 GP、Medicare 免费急诊 UCC、MRI 影像与患者真实 Gap Fee 打卡，零广告零留资。",
  },
};

export default function ZhHomePage() {
  return <HomeView locale="zh" />;
}
