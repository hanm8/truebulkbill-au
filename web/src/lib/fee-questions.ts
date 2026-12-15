import { buildAlternates, buildZhAlternates, type Locale } from "./i18n";

export const questions = {
  "who-is-eligible-for-bulk-billing": {
    kind: "eligibility",
    en: {
      title: "Who is eligible for bulk billing in Australia?",
      answer:
        "Anyone eligible for Medicare can ask for bulk billing. You don’t need a concession card at every clinic. The GP must agree to bulk bill the service you book.",
      description:
        "Check GP bulk billing for adults, children and concession card holders. Search nearby clinics by patient group and check the fee for your visit.",
    },
    zh: {
      title: "在澳洲，谁可以享受 Bulk Billing？",
      answer:
        "符合 Medicare 条件的人都可以询问全额结算。有些诊所不要求优惠卡，具体要看接诊医生是否为这次服务提供全额结算。",
      description:
        "普通成人、儿童和优惠卡持有人如何判断 GP 是否提供全额结算？按就诊人条件查找附近诊所，核对本次问诊费用。",
    },
  },
  "mixed-billing-vs-bulk-billing": {
    kind: "comparison",
    en: {
      title: "Mixed billing vs bulk billing",
      answer:
        "A bulk billed service costs you $0. At a mixed billing clinic, the same GP may bulk bill some visits and charge a private fee for others. Ask about your appointment before you book.",
      description:
        "What does mixed billing mean at a GP? Compare a $0 visit with a private fee, calculate the gap from a quote and find nearby bulk billing options.",
    },
    zh: {
      title: "Mixed Billing 和 Bulk Billing 有什么区别？",
      answer:
        "采用 Bulk Billing 的服务自付 $0。混合收费诊所的同一位医生，可能为部分问诊全额结算，其他问诊按私人标准收费。预约前先问清这一次怎么收。",
      description: "用诊所报价算 GP 问诊自付差额，比较混合收费和全额结算，再按收费方式查询附近诊所。",
    },
  },
} as const;

export type QuestionSlug = keyof typeof questions;
export const questionSlugs = Object.keys(questions) as QuestionSlug[];
export function isQuestion(value: string): value is QuestionSlug {
  return Object.hasOwn(questions, value);
}
export function questionMetadata(slug: string, locale: Locale) {
  if (!isQuestion(slug)) return {};
  const { title, description } = questions[slug][locale];
  const path = "/guides/" + slug;
  const alternates = locale === "en" ? buildAlternates(path) : buildZhAlternates(path);
  return {
    title,
    description,
    alternates,
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      type: "article" as const,
      locale: locale === "en" ? "en_AU" : "zh_CN",
      siteName: "TrueBulkBill AU",
    },
  };
}

// These GP pages have a dedicated nearby search and locally checked examples.
// Reuse the established suburb URL instead of creating a second version.
export const localFeePages = {
  melbourne: { suburb: "Melbourne", name: "Melbourne CBD", postcode: "3000" },
  carnegie: { suburb: "Carnegie", name: "Carnegie", postcode: "3163" },
  "glen-huntly": { suburb: "Glen Huntly", name: "Glen Huntly", postcode: "3163" },
  murrumbeena: { suburb: "Murrumbeena", name: "Murrumbeena", postcode: "3163" },
} as const;
export function feeArea(state: string, suburb: string, category: string) {
  return state === "vic" && category === "bulk-billing-gp" && Object.hasOwn(localFeePages, suburb)
    ? localFeePages[suburb as keyof typeof localFeePages]
    : undefined;
}
export function localGPPath(suburb: string) {
  return "/vic/" + suburb + "/bulk-billing-gp";
}
