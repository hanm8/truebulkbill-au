import type { Clinic, SuburbSummary } from "@/lib/clinics";

export type Locale = "en" | "zh";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://truebulkbill.com.au";

export const STATE_ZH: Record<string, { name: string; capital: string }> = {
  VIC: { name: "维多利亚州 (VIC)", capital: "墨尔本" },
  NSW: { name: "新南威尔士州 (NSW)", capital: "悉尼" },
  QLD: { name: "昆士兰州 (QLD)", capital: "布里斯班" },
  WA: { name: "西澳大利亚州 (WA)", capital: "珀斯" },
  SA: { name: "南澳大利亚州 (SA)", capital: "阿德莱德" },
  NT: { name: "北领地 (NT)", capital: "达尔文" },
  TAS: { name: "塔斯马尼亚州 (TAS)", capital: "霍巴特" },
  ACT: { name: "首都领地 (ACT)", capital: "堪培拉" },
};

export const CATEGORY_ZH: Record<string, { label: string; shortLabel: string; description: string }> = {
  "bulk-billing-gp": {
    label: "100% 全额报销家庭医生 (Bulk Billing GP)",
    shortLabel: "全额免费 GP",
    description: "已注册澳洲联邦卫生部官方 Bulk Billing GP 名单的家庭医生诊所（符合 Medicare 条件的普通问诊 0 元自付 Gap）。",
  },
  "urgent-care": {
    label: "联邦 Medicare 免费急诊诊所 (Urgent Care)",
    shortLabel: "免费急诊 UCC",
    description: "澳洲联邦政府 Medicare Urgent Care Clinics，持 Medicare 卡免预约看非危及生命的急症，100% 全额免费。",
  },
  "bulk-billing-mri": {
    label: "Medicare 认证核磁共振 (MRI 影像)",
    shortLabel: "MRI 影像",
    description: "持有澳洲联邦卫生部官方 Medicare LSPN 牌照的 MRI 扫描点。预约时请根据您的转诊单确认是否可 $0 Bulk Billing。",
  },
  "pet-scan": {
    label: "Medicare 认证 PET 扫描中心",
    shortLabel: "PET 扫描",
    description: "澳洲联邦卫生部认证的 Medicare PET 扫描机构，预约时请核对您的转诊项目报销与自付情况。",
  },
  "womens-health": {
    label: "联邦专项女性健康与盆腔痛诊所",
    shortLabel: "女性健康",
    description: "澳洲联邦政府资助的子宫内膜异位症与盆腔痛专项诊所，预约时请确认 Medicare 报销细则。",
  },
  "mental-health": {
    label: "联邦 Medicare 免费心理健康中心",
    shortLabel: "免费心理中心",
    description: "澳洲联邦政府资助的围产期及 Medicare 心理健康中心，为符合条件人士提供免费心理支持。",
  },
};

export const NATIONWIDE_CHINESE_HUBS = [
  { state: "vic", slug: "box-hill", label: "Box Hill 博士山 (VIC 3128)" },
  { state: "vic", slug: "glen-waverley", label: "Glen Waverley (VIC 3150)" },
  { state: "vic", slug: "clayton", label: "Clayton 莫纳什 (VIC 3168)" },
  { state: "vic", slug: "melbourne", label: "Melbourne CBD 墨尔本市中心 (3000)" },
  { state: "nsw", slug: "hurstville", label: "Hurstville 好市围 (NSW 2220)" },
  { state: "nsw", slug: "burwood", label: "Burwood 宝活 (NSW 2134)" },
  { state: "nsw", slug: "parramatta", label: "Parramatta 帕拉马塔 (NSW 2150)" },
  { state: "nsw", slug: "sydney", label: "Sydney CBD 悉尼市中心 (2000)" },
  { state: "qld", slug: "sunnybank", label: "Sunnybank 袁氏行/森尼班克 (QLD 4109)" },
  { state: "qld", slug: "brisbane-city", label: "Brisbane City 布里斯班市中心 (4000)" },
  { state: "wa", slug: "perth", label: "Perth 珀斯 (WA 6000)" },
  { state: "sa", slug: "adelaide", label: "Adelaide 阿德莱德 (SA 5000)" },
];

export function localePrefix(locale: Locale): string {
  return locale === "zh" ? "/zh" : "";
}

export function withLocale(locale: Locale, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (locale === "en") return clean;
  if (clean === "/") return "/zh";
  if (clean.startsWith("/#")) return `/zh${clean.slice(1)}`;
  return `/zh${clean}`;
}

export function buildAlternates(enPath: string) {
  const clean = enPath.startsWith("/") ? enPath : `/${enPath}`;
  const zhPath = clean === "/" ? "/zh" : `/zh${clean}`;
  return {
    canonical: `${SITE_URL}${clean}`,
    languages: {
      "en-AU": `${SITE_URL}${clean}`,
      "zh-Hans-AU": `${SITE_URL}${zhPath}`,
      "x-default": `${SITE_URL}${clean}`,
    },
  };
}

export function buildZhAlternates(enPath: string) {
  const clean = enPath.startsWith("/") ? enPath : `/${enPath}`;
  const zhPath = clean === "/" ? "/zh" : `/zh${clean}`;
  return {
    canonical: `${SITE_URL}${zhPath}`,
    languages: {
      "en-AU": `${SITE_URL}${clean}`,
      "zh-Hans-AU": `${SITE_URL}${zhPath}`,
      "x-default": `${SITE_URL}${clean}`,
    },
  };
}

export function localizeClinicBadge(clinic: Clinic, locale: Locale): string {
  if (locale === "en") return clinic.billingBadge;
  if (clinic.category === "gp") return "100% 全额报销 GP ($0 Gap)";
  if (clinic.category === "urgent-care") return "100% 免费急诊 UCC";
  if (clinic.category === "mri-imaging") return "Medicare 认证 MRI（预约确认自付）";
  if (clinic.category === "pet-imaging") return "Medicare 认证 PET 扫描";
  if (clinic.category === "womens-health") return "联邦 Medicare 资助专项诊所";
  if (clinic.category === "mental-health") {
    return clinic.billingBadge.includes("(Operational)") ? "免费心理健康中心 · 已开放" : "心理健康中心 · 筹建中，请确认开放时间";
  }
  return clinic.billingBadge;
}

export function localizeCategoryLabel(clinic: Clinic, locale: Locale): string {
  if (locale === "en") return clinic.categoryLabel;
  return CATEGORY_ZH[clinic.categorySlug]?.shortLabel || clinic.categoryLabel;
}

export function localizeBillingNote(clinic: Clinic, locale: Locale): string {
  if (locale === "en") return clinic.billingNote;
  if (clinic.category === "gp") {
    return "已收录于澳洲联邦卫生部官方 Bulk Billing GP 名单（BBPIP 计划：符合条件的 Medicare 普通问诊 100% 全额报销，$0 自付差价）。";
  }
  if (clinic.category === "urgent-care") {
    return "澳洲联邦 Medicare Urgent Care Clinic 免费急诊诊所——持 Medicare 卡即可免费看非危及生命的急诊，支持 Walk-in 与延长营业时间。";
  }
  if (clinic.category === "mri-imaging") {
    return `持有澳洲联邦 Medicare 官方牌照的 MRI 影像点${clinic.lspn ? `（LSPN ${clinic.lspn}）` : ""}。是否 0 元 Bulk Billing 取决于 GP/专科转诊单项目，预约时请电话确认。`;
  }
  if (clinic.category === "pet-imaging") {
    return "澳洲联邦卫生部认证的 Medicare PET 扫描点。预约时请与影像机构确认您的转诊编码是否可全额报销。";
  }
  if (clinic.category === "womens-health") {
    return "澳洲联邦政府资助的子宫内膜异位症与盆腔痛诊所。预约时请向诊所确认具体问诊报销细则。";
  }
  if (clinic.category === "mental-health") {
    return "澳洲联邦政府资助的围产期与 Medicare 心理健康中心，为符合条件人士提供免费心理健康支持。";
  }
  return clinic.billingNote;
}

export function localizeStateName(stateCode: string, enName: string, locale: Locale): string {
  if (locale === "en") return enName;
  return STATE_ZH[stateCode.toUpperCase()]?.name || enName;
}

export function localizeStateCapital(stateCode: string, enCapital: string, locale: Locale): string {
  if (locale === "en") return enCapital;
  return STATE_ZH[stateCode.toUpperCase()]?.capital || enCapital;
}

export function formatSuburbSummaryLine(sub: SuburbSummary, locale: Locale): string {
  if (locale === "en") {
    return `${sub.postcode} · ${sub.gpCount} GPs${sub.mriCount > 0 ? `, ${sub.mriCount} MRI` : ""}${sub.uccCount > 0 ? `, ${sub.uccCount} UCC` : ""}`;
  }
  return `${sub.postcode} · ${sub.gpCount}家GP${sub.mriCount > 0 ? ` · ${sub.mriCount}家MRI` : ""}${sub.uccCount > 0 ? ` · ${sub.uccCount}家急诊` : ""}`;
}
