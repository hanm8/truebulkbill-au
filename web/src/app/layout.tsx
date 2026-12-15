import { DirectoryMetrics } from "@/components/DirectoryMetrics";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Plus_Jakarta_Sans, Newsreader } from "next/font/google";
import "./globals.css";

const ui = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--ui", display: "swap" });
const editorial = Newsreader({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--editorial",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Bulk Billing GP Near Me Australia — 4,088 Clinics | TrueBulkBill AU",
    template: "%s | TrueBulkBill AU",
  },
  description:
    "Independent directory of 100% Bulk Billing GPs, Medicare Urgent Care Clinics, and Medicare-eligible MRI/PET scanners across 1,892 Australian suburbs. Sourced from public Dept of Health & Healthdirect data.",
  keywords: [
    "bulk billing gp near me",
    "bulk billing doctors near me",
    "bulk billing doctors melbourne",
    "bulk billing gp box hill",
    "bulk billing mri near me",
    "medicare urgent care clinic near me",
    "bulk billing clinic australia",
  ],
  openGraph: {
    type: "website",
    locale: "en_AU",
    siteName: "TrueBulkBill AU",
    title: "Bulk Billing GP Near Me Australia — Independent Directory (4,088 Clinics)",
    description:
      "Search 3,337 Bulk Billing GPs, 137 Medicare Urgent Care Clinics, and 560 MRI/PET imaging centres across Australia. Free independent directory, zero lead forms.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" className={`${ui.variable} ${editorial.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <DirectoryMetrics />
        <SiteHeader />
        <main id="main" className="shell flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
