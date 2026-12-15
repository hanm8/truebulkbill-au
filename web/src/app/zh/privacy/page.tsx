import type { Metadata } from "next";
import { buildZhAlternates } from "@/lib/i18n";
import { PrivacyView } from "@/components/views/PrivacyView";

export const metadata: Metadata = {
  title: "隐私政策 (Privacy Policy)",
  description:
    "TrueBulkBill AU 隐私政策：无需注册账号，不收集 Medicare 卡号或病历信息，仅在授权时临时使用 GPS 排序距离。",
  alternates: buildZhAlternates("/privacy"),
};

export default function ZhPrivacyPage() {
  return <PrivacyView locale="zh" />;
}
