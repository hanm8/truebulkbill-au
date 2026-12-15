import { DirectoryMetrics } from "@/components/DirectoryMetrics";
import type { Metadata } from "next";
import { DATASET_STATS } from "@/lib/clinics";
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
    default: "Find a Bulk Billing GP Near Me | TrueBulkBill AU",
    template: "%s | TrueBulkBill AU",
  },
  description:
    "Compare bulk billing and conditional GP fees, Medicare Urgent Care Clinics and MRI/PET sites across Australia. Check fees and Medicare eligibility with the provider before booking.",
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
    title: "Find a Bulk Billing GP Near Me — Independent Directory",
    description:
      `Search ${DATASET_STATS.byCategory.gp.toLocaleString()} listed GP clinics, ${DATASET_STATS.byCategory["urgent-care"].toLocaleString()} Medicare Urgent Care Clinics and MRI/PET sites across Australia. Confirm fees before booking.`,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" className={`${ui.variable} ${editorial.variable}`}>
      <head>
        <link rel="describedby" type="text/plain" href="/llms.txt" />
        <link rel="service-doc" type="text/markdown" href="/AGENTS.md" />
        <link rel="service-desc" type="application/vnd.oai.openapi+json" href="/openapi.json" />
      </head>
      <body className="flex min-h-dvh flex-col antialiased">
        <DirectoryMetrics />
        <SiteHeader />
        <main id="main" className="shell flex-1">
          {children}
        </main>
        <SiteFooter counts={DATASET_STATS.byState} />
      </body>
    </html>
  );
}
