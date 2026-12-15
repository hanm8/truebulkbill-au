import type { Metadata } from "next";
import { hubMetadata } from "@/lib/seo-meta";
import { BulkBillingGuideView } from "@/components/views/BulkBillingGuideView";

export const metadata: Metadata = hubMetadata("guide", "en");

export default function Page() {
  return <BulkBillingGuideView locale="en" />;
}
