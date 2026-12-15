import { activeConfirmation } from "@/lib/gp-fees";
import { BadgeCheck } from "lucide-react";
import type { Clinic } from "@/lib/clinics";
import type { Locale } from "@/lib/i18n";

export function ClinicConfirmation({ clinic, locale }: { clinic: Clinic; locale: Locale }) {
  const confirmation = activeConfirmation(clinic.gpEvidence?.confirmation, Date.now());
  if (!confirmation) return null;
  const day = new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-AU", {
    timeZone: "Australia/Melbourne",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(confirmation.confirmedAt));
  return (
    <span
      className="clinic-confirmation inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300"
      title={
        locale === "zh"
          ? "诊所提交，身份和收费说明经目录审核。此标记不代表政府认证。"
          : "Clinic confirmed. Submitted by the clinic and reviewed by TrueBulkBill. No government endorsement."
      }
    >
      <BadgeCheck size={16} aria-hidden />
      {locale === "zh" ? "诊所官方确认" : "Official clinic update"} ·{" "}
      <time dateTime={confirmation.confirmedAt}>{day}</time>
    </span>
  );
}
