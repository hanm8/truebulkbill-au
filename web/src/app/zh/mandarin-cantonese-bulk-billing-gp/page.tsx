import type { Metadata } from "next";
import { hubMetadata } from "@/lib/seo-meta";
import { ChineseGpHubView } from "@/components/views/ChineseGpHubView";

export const metadata: Metadata = hubMetadata("chinese", "zh");

export default function Page() {
  return <ChineseGpHubView locale="zh" />;
}
