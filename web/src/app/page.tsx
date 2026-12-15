import type { Metadata } from "next";
import { HomeView } from "@/components/views/HomeView";
import { buildAlternates } from "@/lib/i18n";

export const metadata: Metadata = {
  alternates: buildAlternates("/"),
};

export default function HomePage() {
  return <HomeView locale="en" />;
}
