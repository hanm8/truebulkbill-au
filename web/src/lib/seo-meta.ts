import type { Metadata } from "next";
import { buildAlternates, buildZhAlternates, type Locale } from "@/lib/i18n";
import { CITY_RADIUS_KM, HUB_PAGES, cityPath, type HubPage } from "@/lib/cities";
import {
  CHINESE_CLINICS,
  DATA_YEAR,
  MRI_CLINICS,
  UCC_CLINICS,
  WEEKEND_CLINICS,
  fmt,
  getCityData,
} from "@/lib/seo-data";

/** Titles + descriptions for the 26 SEO URLs. Counts are computed from the dataset at build time. */

function alternatesFor(locale: Locale, enPath: string) {
  return locale === "zh" ? buildZhAlternates(enPath) : buildAlternates(enPath);
}

export function hubPath(key: HubPage["key"]): string {
  const hub = HUB_PAGES.find((h) => h.key === key);
  if (!hub) throw new Error("Unknown hub: " + key);
  return hub.path;
}

export function cityMetadata(slug: string, locale: Locale): Metadata {
  const data = getCityData(slug);
  if (!data) return {};
  const { city, counts } = data;
  const alternates = alternatesFor(locale, cityPath(city.slug));
  if (locale === "zh") {
    return {
      title:
        city.nameZh +
        " Bulk Billing 免费家庭医生 (GP)：" +
        fmt(counts.gpCount) +
        " 家全额报销诊所 (" +
        DATA_YEAR +
        ")",
      description:
        "查看" +
        city.nameZh +
        " (" +
        city.name +
        ") CBD 周边 " +
        CITY_RADIUS_KM +
        " 公里内 " +
        fmt(counts.gpCount) +
        " 家 Bulk Billing GP、" +
        fmt(counts.uccCount) +
        " 家 Medicare 紧急护理诊所 (UCC) 与 " +
        fmt(counts.mriCount) +
        " 个 Medicare MRI 网点。独立免费名录，数据来自澳洲卫生部与 Healthdirect 公开数据集。",
      alternates,
    };
  }
  return {
    title:
      "Bulk Billing Doctors in " +
      city.name +
      " " +
      city.stateCode +
      ": " +
      fmt(counts.gpCount) +
      " GPs & " +
      fmt(counts.uccCount) +
      " Urgent Care Clinics (" +
      DATA_YEAR +
      ")",
    description:
      "Compare " +
      fmt(counts.gpCount) +
      " bulk billing GP clinics, " +
      fmt(counts.uccCount) +
      " Medicare Urgent Care Clinics and " +
      fmt(counts.mriCount) +
      " Medicare-eligible MRI sites within " +
      CITY_RADIUS_KM +
      " km of the " +
      city.name +
      " CBD. Independent free directory built on public Department of Health & Healthdirect data.",
    alternates,
  };
}

export function hubMetadata(key: HubPage["key"], locale: Locale): Metadata {
  const alternates = alternatesFor(locale, hubPath(key));
  const zh = locale === "zh";
  const mri = fmt(MRI_CLINICS.length);
  const ucc = fmt(UCC_CLINICS.length);
  const weekend = fmt(WEEKEND_CLINICS.length);
  const sevenDay = fmt(WEEKEND_CLINICS.filter((c) => c.open7Days === true).length);
  const chinese = fmt(CHINESE_CLINICS.length);

  switch (key) {
    case "mri":
      return zh
        ? {
            title: "澳洲 Bulk Billing MRI 核磁共振：" + mri + " 个 Medicare 认可网点 (" + DATA_YEAR + ")",
            description:
              "按州查找全澳 " +
              mri +
              " 个 Medicare 认可的 MRI 核磁共振网点，了解 GP 与专科医生转诊规则、LSPN 编号，以及预约前如何确认能否全额报销。独立免费名录。",
            alternates,
          }
        : {
            title: "Bulk Billing MRI Near Me: " + mri + " Medicare-Eligible MRI Sites (" + DATA_YEAR + ")",
            description:
              "Find " +
              mri +
              " Medicare-eligible MRI sites by state and learn when an MRI is bulk billed: GP vs specialist referrals, the LSPN, and what to ask before you book. Independent free directory.",
            alternates,
          };
    case "ucc":
      return zh
        ? {
            title: "Medicare 紧急护理诊所 (UCC)：全澳 " + ucc + " 家免预约、全额报销诊所",
            description:
              "按州查找全澳 " +
              ucc +
              " 家 Medicare Urgent Care Clinic（常被称为“免费急诊”，但不是医院急诊）：持 Medicare 卡全额报销，无需预约或转诊。了解 UCC 能看什么，以及何时应拨打 000。",
            alternates,
          }
        : {
            title: "Medicare Urgent Care Clinics Near Me: All " + ucc + " Bulk Billed Walk-In Clinics",
            description:
              "Find all " +
              ucc +
              " Medicare Urgent Care Clinics by state. Bulk billed, walk-in, no referral needed. See what a UCC treats and when to call 000 or go to an emergency department instead.",
            alternates,
          };
    case "weekend":
      return zh
        ? {
            title: "周末营业的 Bulk Billing GP：" + weekend + " 家周六、周日或 7 天营业诊所",
            description:
              "按州查找 " +
              weekend +
              " 家官网注明周六或周日营业的 Bulk Billing 诊所，其中 " +
              sevenDay +
              " 家 7 天营业，并附在线预约直达链接。独立免费名录。",
            alternates,
          }
        : {
            title: "Weekend Bulk Billing GPs: " + weekend + " Clinics Open Saturday, Sunday or 7 Days",
            description:
              "Find " +
              weekend +
              " bulk billing clinics whose websites list Saturday or Sunday hours, including " +
              sevenDay +
              " open 7 days. Grouped by state with direct online booking links. Independent free directory.",
            alternates,
          };
    case "chinese":
      return zh
        ? {
            title: "澳洲中文 Bulk Billing 家庭医生：" + chinese + " 家说国语 / 粤语的 GP 诊所",
            description:
              "按州查找 " +
              chinese +
              " 家官网注明提供国语或粤语服务的 Bulk Billing 诊所，覆盖墨尔本 Box Hill、Glen Waverley，悉尼 Hurstville、Burwood，布里斯班 Sunnybank 等华人社区。",
            alternates,
          }
        : {
            title: "Mandarin & Cantonese Speaking Bulk Billing GPs in Australia (" + chinese + " Clinics)",
            description:
              "Find " +
              chinese +
              " bulk billing clinics whose websites list Mandarin or Cantonese speaking doctors, grouped by state, with quick links to Box Hill, Glen Waverley, Hurstville, Burwood, Sunnybank and more.",
            alternates,
          };
    case "guide":
    default:
      return zh
        ? {
            title: "澳洲 Bulk Billing 是什么？" + DATA_YEAR + " 全额报销规则与怎么报销",
            description:
              "Bulk Billing 指医生直接向 Medicare 收费，患者自付 $0。一文看懂全额报销、混合收费与私人收费的区别，2025 年 11 月 1 日新政，以及如何避免意外的 gap 自付费用。",
            alternates,
          }
        : {
            title: "What Is Bulk Billing? Meaning & Rules in Australia (" + DATA_YEAR + " Guide)",
            description:
              "Bulk billing means your doctor bills Medicare directly and you pay nothing. A plain-English guide to bulk, mixed and private billing, the 1 November 2025 changes, and how to avoid gap fees.",
            alternates,
          };
  }
}
