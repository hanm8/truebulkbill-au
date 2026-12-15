import type { Metadata } from "next";
import PracticeForm from "./PracticeForm";

export const metadata: Metadata = {
  title: "Clinic billing update",
  description: "Private clinic billing information submission.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PracticePage() {
  return <PracticeForm />;
}
