import type { Metadata } from "next";
import { hubMetadata } from "@/lib/seo-meta";
import { UrgentCareHubView } from "@/components/views/UrgentCareHubView";

export const metadata: Metadata = hubMetadata("ucc", "en");

export default function Page() {
  return <UrgentCareHubView locale="en" />;
}
