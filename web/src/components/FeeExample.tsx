import { connection } from "next/server";
import Link from "next/link";
import { getClinicBySlug } from "@/lib/clinics";
import { GPVisitRules } from "./GPVisitRules";
import { withLocale, type Locale } from "@/lib/i18n";

const examples = {
  carnegie: {
    en: "Does Carnegie Central Medical Clinic bulk bill?",
    zh: "Carnegie Central Medical Clinic 能全额结算吗？",
    slugs: ["carnegie-central-medical-clinic-carnegie-3163", "carnegie-family-clinic-carnegie-3163"],
  },
  "glen-huntly": {
    en: "Who can get bulk billing in Glen Huntly?",
    zh: "Glen Huntly 的两家诊所各有哪些免自付条件？",
    slugs: ["your-health-place-medical-centre-glen-huntly-3163", "glen-huntly-medical-glen-huntly-3163"],
  },
  murrumbeena: {
    en: "What GP options are close to Murrumbeena?",
    zh: "Murrumbeena 附近有哪些可以核对收费的诊所？",
    slugs: ["hughesdale-family-medical-centre-hughesdale-3166", "carnegie-family-clinic-carnegie-3163"],
  },
  melbourne: {
    en: "Do Melbourne CBD clinics bulk bill all patients?",
    zh: "墨尔本市中心的诊所对所有人都全额结算吗？",
    slugs: ["myclinic-qv-melbourne-3000", "la-trobe-st-medical-melbourne-3000"],
  },
  ages: {
    en: "Does a 16-year-old qualify? Compare two Melbourne clinics",
    zh: "16 岁符合条件吗？比较墨尔本两家诊所",
    slugs: ["your-health-place-medical-centre-glen-huntly-3163", "hughesdale-family-medical-centre-hughesdale-3166"],
  },
};

export async function FeeExample({ example, locale }: { example: string; locale: Locale }) {
  const item = Object.hasOwn(examples, example) ? examples[example as keyof typeof examples] : null;
  if (!item) return null;
  await connection();
  const zh = locale === "zh";
  const policies = item.slugs.flatMap((slug) => {
    const c = getClinicBySlug(slug);
    const evidence = c?.gpEvidence;
    if (!c || !evidence || !(evidence.policy || evidence.confirmation)) return [];
    return [
      <div key={slug}>
        <Link href={withLocale(locale, "/clinic/" + slug)}>
          {slug === "myclinic-qv-melbourne-3000" ? "MyClinic QV" : c.name}
        </Link>
        <GPVisitRules evidence={evidence} locale={locale} />
        {evidence.confirmation ? (
          <span>
            {zh ? "诊所确认" : "Confirmed by practice"} · {evidence.confirmation.confirmedAt.slice(0, 10)}
          </span>
        ) : (
          evidence.feeUrl && (
            <a data-action="fees" href={evidence.feeUrl} rel="noreferrer" target="_blank">
              {zh ? "诊所收费原文" : "Clinic fee policy"} · {evidence.checkedAt}
            </a>
          )
        )}
      </div>,
    ];
  });
  if (policies.length !== item.slugs.length) return null;
  return (
    <details className="fee-example" open={example === "ages"}>
      <summary>{item[locale]}</summary>
      <div>{policies}</div>
    </details>
  );
}
