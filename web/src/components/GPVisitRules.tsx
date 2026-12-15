import {
  Users,
  Stethoscope,
  IdCard,
  Clock,
  CircleAlert,
  CircleHelp,
  PhoneCall,
  type LucideIcon,
} from "lucide-react";
import { detailVisitRules, visitRules, type GPEvidence, type RuleLine } from "@/lib/gp-fees";
import type { Locale } from "@/lib/i18n";

const icons: Record<RuleLine["kind"], LucideIcon> = {
  age: Users,
  doctor: Stethoscope,
  card: IdCard,
  time: Clock,
  paid: CircleAlert,
  extra: CircleHelp,
  check: CircleHelp,
  phone: PhoneCall,
};

export function GPVisitRules({
  evidence,
  locale,
  detail = false,
}: {
  evidence?: GPEvidence;
  locale: Locale;
  detail?: boolean;
}) {
  const zh = locale === "zh";
  const rules = detail ? detailVisitRules(evidence) : visitRules(evidence);
  return (
    <ul className="visit-rules" aria-label={zh ? "适用条件和例外" : "Eligibility and exceptions"}>
      {rules.map(({ kind, en, zh: cn }, index) => {
        const Icon = icons[kind];
        return (
          <li key={index} data-rule={kind}>
            <Icon size={16} aria-hidden />
            <span>{zh ? cn : en}</span>
          </li>
        );
      })}
    </ul>
  );
}
