import type { Metadata } from "next";
import { buildZhAlternates } from "@/lib/i18n";
import { TermsView } from "@/components/views/TermsView";

export const metadata: Metadata = {
  title: "使用条款、数据误差提示与免责声明",
  description:
    "TrueBulkBill AU 使用条款与免责声明：独立免费澳洲诊所查询工具，页面信息可能存在误差或变更，就诊前请直接向诊所确认。",
  alternates: buildZhAlternates("/terms"),
};

export default function ZhTermsPage() {
  return <TermsView locale="zh" />;
}
