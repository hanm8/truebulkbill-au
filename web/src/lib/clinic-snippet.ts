import type { Clinic } from "./clinics";
import { billingGroup, currentGP } from "./gp-fees";
import type { Locale } from "./i18n";

function contact(c: Clinic, zh: boolean, checkFirst = false) {
  const phone = c.phone?.trim();
  const call = phone ? (zh ? "致电 " + phone + " 确认。" : "Call " + phone + " to check.") : "";
  const first = checkFirst && call ? call + (zh ? "" : " ") : "";
  if (c.bookingUrl && /^https?:\/\//i.test(c.bookingUrl)) {
    const provider = c.bookingProvider?.trim();
    if (provider) return first + (zh ? "可通过 " + provider + " 预约。" : "Book via " + provider + ".");
    return first + (zh ? "可在线预约。" : "Book online.");
  }
  return call || (zh ? "查看地址和路线。" : "See address and directions.");
}

function gpSnippet(c: Clinic, locale: Locale) {
  const zh = locale === "zh";
  const e = c.gpEvidence;
  const group = billingGroup(e);
  const confirmation = e?.confirmation;
  const location = [c.suburb, c.state, c.postcode].join(" ");
  const action = contact(c, zh, group === "review");
  const existing = confirmation?.newPatients === "no";
  let label: string;
  let detail: string;
  if (group === "conditional") {
    label = zh ? "谁能免自付？" : "Bulk billing eligibility";
    // Keep the full reviewed policy together. Removing a later sentence can
    // turn a weekday-only or selected-GP concession into a general promise.
    const policy = confirmation
      ? (zh ? confirmation.summaryZh : confirmation.summary)
      : e?.policy?.[locale];
    detail = policy || (zh ? "免自付取决于患者资格、医生或时段，请先确认。" :
      "Check which patients, doctors and appointment times qualify for bulk billing.");
  } else if (group === "private") {
    label = zh ? "私人收费" : "Private billing";
    detail = zh ? "普通 GP 问诊需自付，请在预约前确认费用。" : "Standard GP visits attract a fee. Check your gap before booking.";
  } else if (group === "general") {
    label = zh ? "GP 免自付条件" : "Bulk billing";
    if (c.bookingUrl && c.name.length + c.suburb.length < 35) {
      label += zh ? "与预约" : " & booking";
    }
    if (!confirmation && e?.state === "government_only") {
      detail = zh ? "政府名录列为免自付 GP，预约前请确认本次 Medicare 问诊是否适用。"
        : "Listed for bulk billing by the government. Check if your Medicare visit qualifies.";
    } else {
      detail = zh ? "符合条件的 Medicare 普通 GP 问诊可免自付，额外服务请先确认。"
        : "Bulk billing for eligible standard Medicare GP visits. Check extra services before booking.";
    }
  } else {
    label = zh ? "看 GP 能免自付吗？" : "Bulk billing?";
    detail = zh ? "免自付条件尚未核实，预约前请确认接诊医生和时段。"
      : "Bulk billing unconfirmed. Check with your GP before booking.";
  }
  const alreadyLocal = c.name.toLowerCase().includes(c.suburb.toLowerCase());
  const place = alreadyLocal ? "" : zh ? "（" + c.suburb + "）" : " in " + c.suburb;
  const restriction = existing ? (zh ? "仅限复诊患者。" : "Existing patients only.") : "";
  const title = zh ? c.name + place + " · " + label
    : group === "review" ? c.name + (alreadyLocal ? "" : ", " + c.suburb) + " – " + label
    : c.name + " – " + label + place;
  const parts = group === "conditional" ? [restriction, action, detail] : [restriction, detail, action];
  const description = [location + (zh ? "。" : "."), ...parts].filter(Boolean).join(zh ? "" : " ");
  return { title, description };
}

export function clinicSnippet(c: Clinic, locale: Locale) {
  if (c.category === "gp") return gpSnippet(currentGP(c), locale);
  const zh = locale === "zh";
  const name = c.name;
  if (c.category === "mri-imaging" || c.category === "pet-imaging") {
    const scan = c.category === "mri-imaging" ? "MRI" : "PET";
    const street = c.address.split(",")[0].trim();
    const service = name.toUpperCase().includes(scan) ? name : name + " " + scan;
    return {
      title: service + (zh ? " 免自付条件 · " : " bulk billing? – ") + street + ", " + c.suburb,
      description: zh ? scan + " 检查能否免自付取决于转诊项目，预约前请向影像中心确认。" + c.address
        : "Check whether your " + scan + " referral qualifies for bulk billing before booking. Find directions to " + c.address + ".",
    };
  }
  if (c.category === "urgent-care") {
    return {
      title: name + (zh ? " · 免自付，无需预约" : " – Bulk-billed walk-ins"),
      description: zh ? c.suburb + " 非危及生命的紧急护理，持 Medicare 卡可免自付，无需预约。查看地址和路线。"
        : "Walk in for urgent, non-life-threatening care in " + c.suburb + ". Bulk billed for Medicare cardholders. No appointment needed. See directions.",
    };
  }
  if (c.category === "womens-health") {
    return {
      title: name + ", " + c.suburb + (zh ? " · 盆腔痛问诊费用" : " – Pelvic pain care & billing"),
      description: zh ? c.suburb + " 子宫内膜异位症和盆腔痛门诊。请先确认本次问诊是否免自付。" + contact(c, zh)
        : "Endometriosis and pelvic pain care in " + c.suburb + ". Confirm bulk billing for your visit. " + contact(c, zh),
    };
  }
  const open = c.billingBadge.includes("(Operational)");
  return {
    title: name + " – " + c.suburb,
    description: open
      ? (zh ? "符合条件者可获得免费心理健康支持。查看地址和路线。" : "Free mental health support for eligible patients. Check eligibility and directions.")
      : (zh ? "请先确认中心是否已开放及免费服务的适用条件。" : "Check whether the centre has opened and who qualifies for free mental health support."),
  };
}
