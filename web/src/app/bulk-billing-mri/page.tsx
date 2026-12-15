import type { Metadata } from "next";
import { hubMetadata } from "@/lib/seo-meta";
import { MriHubView } from "@/components/views/MriHubView";

export const metadata: Metadata = hubMetadata("mri", "en");

export default function Page() {
  return <MriHubView locale="en" />;
}
