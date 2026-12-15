import type { Metadata } from "next";
import { hubMetadata } from "@/lib/seo-meta";
import { WeekendGpHubView } from "@/components/views/WeekendGpHubView";

export const metadata: Metadata = hubMetadata("weekend", "en");

export default function Page() {
  return <WeekendGpHubView locale="en" />;
}
