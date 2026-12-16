import type { Clinic, DatasetStats, SuburbSummary } from "./clinics";

// Only dated, reviewed rules or an active clinic confirmation can describe a group.
export type GPConditions = {
  childUnder?: number | null;
  pension?: boolean;
  healthCare?: boolean;
  dva?: boolean;
  dvaGold?: boolean;
  weekdaysOnly?: boolean;
  selectedDoctors?: boolean;
};
export type ClinicConfirmation = GPConditions & {
  billing: "all" | "private" | "conditional";
  newPatients: "yes" | "no" | "unknown";
  confirmedAt: string;
  reviewedAt: string;
  expiresAt: string;
  summary: string;
  summaryZh?: string;
};
export type GPSource = "consistent" | "review" | "conditional" | "clinic_only" | "government_only" | "private";
export type RuleLine = {
  kind: "age" | "time" | "doctor" | "card" | "paid" | "extra" | "check" | "phone";
  en: string;
  zh: string;
};
// Opening hours alone are never evidence of weekend bulk billing.
type DayRule = "open" | "closed" | "paid" | "listed";
export type GPEvidence = {
  hours?: { sat?: DayRule; sun?: DayRule; hoursSource: string };
  appointment?: { day: "sat" | "sun"; group: BillingOption };
  state: GPSource;
  government: boolean;
  checkedAt?: string;
  feeUrl?: string;
  policy?: { en: string; zh: string; lines?: RuleLine[] };
  confirmation?: ClinicConfirmation;
  conditions?: GPConditions;
};
type SnapshotRow = GPEvidence & {
  key: string;
  name: string;
  slug: string;
  dvaGold?: boolean;
  prefill?: GPConditions & { billing?: string };
  aliases?: string[];
  additional?: boolean;
  address: string;
  postcode: string;
  suburb: string;
  lat?: number;
  lng?: number;
  website?: string;
  phone?: string;
  bookingUrl?: string;
};
type Snapshot = { governmentAsOf: string; practices: SnapshotRow[] };

function publicConditions(rules: GPConditions): GPConditions {
  const { childUnder, pension, healthCare, dva, weekdaysOnly, selectedDoctors } = rules;
  return { childUnder, pension, healthCare, dva, weekdaysOnly, selectedDoctors };
}

export const billingOptions = ["general", "conditional", "review", "private"] as const;
export const visitorOptions = ["child", "age16", "pension", "healthCare", "dva"] as const;
export const ageOptions = ["adult", "child", "age16"] as const;
export const cardOptions = ["medicare", "pension", "healthCare", "dva"] as const;
export const dayOptions = ["sat", "sun"] as const;
export type AgeOption = (typeof ageOptions)[number];
export type CardOption = (typeof cardOptions)[number];
export type DayOption = (typeof dayOptions)[number];
export const sourceOptions = ["clinic", "matched", "government", "website"] as const;
export type BillingOption = (typeof billingOptions)[number];
export type VisitOption = (typeof visitorOptions)[number];
export type EvidenceOption = (typeof sourceOptions)[number];
export type BillingCounts = Record<BillingOption | "all", number>;

export function billingGroup(e?: GPEvidence): BillingOption {
  if (e?.appointment) return e.appointment.group;
  const state = e?.confirmation?.billing ?? e?.state;
  if (state === "conditional" && !e?.confirmation && !e?.policy && !e?.conditions) return "review";
  if (state === "private" || state === "conditional" || state === "review") return state;
  if (state === "all" || state === "consistent" || state === "government_only" || state === "clinic_only")
    return "general";
  return "review";
}

export function sourceMatches(e: GPEvidence | undefined, source: EvidenceOption) {
  if (!e) return false;
  if (source === "clinic") return !!e.confirmation;
  if (source === "government") return e.government;
  if (source === "matched")
    return (
      e.government &&
      !!e.feeUrl &&
      e.state === "consistent" &&
      (!e.confirmation || e.confirmation.billing === "all")
    );
  return !!e.feeUrl;
}

// Compare public policy groups, never dates of birth or Medicare numbers.
// DVA policies are a separate benefit and cannot be inferred from Medicare alone.
export function visitMatches(e: GPEvidence | undefined, visit: VisitOption, weekend = false) {
  const group = billingGroup(e);
  if (group === "general") return visit !== "dva";
  if (group !== "conditional") return false;
  const rules = e?.confirmation ?? e?.conditions;
  if (!rules || (weekend && rules.weekdaysOnly)) return false;
  if (visit === "child" || visit === "age16") return (rules.childUnder ?? 0) >= (visit === "child" ? 16 : 17);
  if (visit === "dva") return rules.dva === true || rules.dvaGold === true;
  return rules[visit] === true;
}

export function matchesPatient(e: GPEvidence | undefined, age?: AgeOption, card?: CardOption) {
  if (!age && !card) return true;
  // A DVA benefits search must be supported by a published DVA rule.
  if (card === "dva") return visitMatches(e, "dva");
  if (billingGroup(e) === "general") return true;
  // A child can qualify through age OR a concession. Medicare alone is not a concession.
  return (
    (!!age && age !== "adult" && visitMatches(e, age)) || (!!card && card !== "medicare" && visitMatches(e, card))
  );
}

export function openOn(c: Clinic, day: "sat" | "sun") {
  const known = c.gpEvidence?.hours?.[day];
  if (known) return known !== "closed";
  return !!(c.open7Days || (day === "sat" ? c.openSaturday : c.openSunday));
}

export function withAppointment(c: Clinic, day: "sat" | "sun"): Clinic {
  const e = c.gpEvidence;
  if (!e) return c;
  const rule = e.hours?.[day];
  const base = billingGroup(e);
  // An update from the practice replaces all earlier billing claims, including exceptions.
  const group: BillingOption =
    base === "private"
      ? "private"
      : e.confirmation
        ? "review"
        : rule === "paid"
          ? "private"
          : rule === "listed" && base === "general"
            ? "general"
            : "review";
  const gpEvidence = { ...e, appointment: { day, group } };
  return {
    ...c,
    gpEvidence,
    billingBadge: gpLabel(gpEvidence, "en"),
    billingNote: gpNote(gpEvidence, "en"),
    billingStatus: group === "general" ? c.billingStatus : "medicare_eligible_confirm_bulk_bill",
  };
}

const labels: Record<GPSource | "all", [string, string]> = {
  consistent: ["Bulk billing listed", "可免自付"],
  government_only: ["Bulk billing listed", "可免自付"],
  clinic_only: ["Bulk billing listed", "可免自付"],
  conditional: ["Bulk billing with conditions", "符合条件可免自付"],
  review: ["Check with clinic", "待确认"],
  private: ["Fee applies", "需付费"],
  all: ["Bulk billing", "可免自付"],
};

export function gpLabel(e: GPEvidence | undefined, lang: "en" | "zh") {
  const zh = lang === "zh";
  if (e?.appointment) {
    const day = e.appointment.day === "sat" ? (zh ? "周六" : "Saturday") : zh ? "周日" : "Sunday";
    const group = e.appointment.group;
    if (group === "private") return zh ? day + "需付费" : day + " fee applies";
    if (group === "review") return zh ? day + "免自付待确认" : day + " billing unconfirmed";
    return zh ? "可免自付" : "Bulk billing listed";
  }
  const label = e?.confirmation?.billing || e?.state || "government_only";
  return labels[label === "conditional" && billingGroup(e) === "review" ? "review" : label][zh ? 1 : 0];
}

// Keep the selected day ahead of general policy. A weekday concession must
// never read as an offer for a paid or unconfirmed Saturday or Sunday.
export function visitRules(e?: GPEvidence): RuleLine[] {
  const group = billingGroup(e);
  const approval = e?.confirmation;
  const rules: RuleLine[] = [];
  if (e?.appointment && group === "private") {
    const exception = e.policy?.lines?.find((line) => line.kind === "paid");
    return [exception ?? { kind: "paid", en: "A fee applies on this day.", zh: "该日问诊需付费。" }];
  }
  if (e?.appointment && group === "review") {
    const saturday = e.appointment.day === "sat";
    const limited = approval?.weekdaysOnly || (!approval && e.conditions?.weekdaysOnly);
    rules.push(
      limited
        ? {
            kind: "phone",
            en: "The listed offer is for weekdays only. Call to check weekend fees.",
            zh: "已公布的免自付条件仅限工作日，周末收费请致电确认。",
          }
        : {
            kind: "phone",
            en: "Call to check bulk billing for your " + (saturday ? "Saturday" : "Sunday") + " appointment.",
            zh: "请先致电确认" + (saturday ? "周六" : "周日") + "这次问诊能否免自付。",
          },
    );
    const eligibility = !approval && e.policy?.lines?.find((line) => line.kind === "age");
    if (eligibility)
      rules.push({ kind: "age", en: "Usual criteria. " + eligibility.en, zh: "普通门诊条件为" + eligibility.zh });
    if (approval?.newPatients === "no")
      rules.push({ kind: "check", en: "Existing patients only.", zh: "仅限复诊患者。" });
    return rules;
  }
  if (approval) {
    if (approval.summary)
      rules.push({ kind: "doctor", en: approval.summary, zh: approval.summaryZh || approval.summary });
    if (approval.newPatients === "no")
      rules.push({ kind: "check", en: "Existing patients only.", zh: "仅限复诊患者。" });
  } else if (e?.policy?.lines?.length) {
    rules.push(...e.policy.lines);
  } else if (e?.policy) {
    rules.push({ kind: "check", en: e.policy.en, zh: e.policy.zh });
  }
  if (rules.length) return rules;
  if (group === "general")
    return [
      {
        kind: "card",
        en: "Eligible Medicare GP visits. Check any extra services.",
        zh: "持 Medicare 卡的普通 GP 问诊。额外服务另行确认。",
      },
    ];
  if (group === "private")
    return [{ kind: "paid", en: "Standard GP visits attract a fee.", zh: "普通 GP 问诊需付费。" }];
  return [callToConfirm];
}

export const callToConfirm: RuleLine = {
  kind: "phone",
  en: "You may need to call the clinic to confirm.",
  zh: "可能需要致电诊所确认。",
};

// Keep any practice-specific instructions, without adding a second reminder.
export function detailVisitRules(e?: GPEvidence) {
  const rules = visitRules(e);
  if (rules.some((line) => line.kind === "phone" || line.kind === "check")) return rules;
  return [...rules, callToConfirm];
}

export function gpNote(evidence: GPEvidence | undefined, lang: "en" | "zh"): string {
  if (evidence?.appointment) {
    return visitRules(evidence)
      .map((rule) => rule[lang])
      .join(lang === "zh" ? "" : " ");
  }
  const zh = lang === "zh",
    confirmation = evidence?.confirmation;
  if (confirmation) {
    const lead =
      confirmation.billing === "all"
        ? zh
          ? "诊所确认符合条件的 Medicare 普通 GP 问诊可全额结算。"
          : "The practice confirms bulk billing for eligible standard Medicare GP visits."
        : confirmation.billing === "conditional"
          ? zh
            ? "诊所确认仅在部分条件下可全额结算。"
            : "The practice confirms that bulk billing depends on eligibility."
          : zh
            ? "诊所确认按私人收费。"
            : "The practice confirms private billing.";
    return [
      lead,
      (zh && confirmation.summaryZh) || confirmation.summary,
      confirmation.newPatients === "no" ? (zh ? "目前不接收新患者。" : "Existing patients only.") : "",
    ]
      .filter(Boolean)
      .join(" ");
  }
  if (evidence?.policy) return evidence.policy[lang];
  if (evidence?.state === "review")
    return zh
      ? "公开收费资料不一致或适用范围不明确，请先向诊所确认本次问诊费用。"
      : "Published fees are unclear or differ between sources. Ask the clinic about your appointment.";
  if (evidence?.state === "conditional")
    return zh
      ? "仅部分患者、医生或时段适用。预约前请核对。"
      : "Bulk billing may depend on your eligibility, GP or appointment time.";
  if (evidence?.state === "private")
    return zh
      ? "诊所列出私人收费，请先核对自付金额。"
      : "The clinic lists private fees. Check your gap before booking.";
  if (evidence?.state === "clinic_only")
    return zh
      ? "诊所官网提及全额结算，本次政府名单未列出。请核对资格。"
      : "The practice advertises bulk billing. We could not match it to the government finder.";
  if (evidence?.state === "consistent")
    return zh
      ? "政府名录和诊所官网均提及全额结算。仅限符合条件的 Medicare 问诊。"
      : "The government finder and clinic website both indicate bulk billing for eligible Medicare visits.";
  return zh
    ? "列于政府全额结算 GP 名录。请向诊所确认本次 Medicare 问诊是否符合条件。"
    : "Listed in the government bulk billing finder. Confirm your Medicare eligibility and any other fees with the clinic.";
}

export function activeConfirmation(confirmation: ClinicConfirmation | undefined, now: number) {
  if (!confirmation || !["all", "conditional", "private"].includes(confirmation.billing)) return undefined;
  const submitted = Date.parse(confirmation.confirmedAt),
    expires = Date.parse(confirmation.expiresAt);
  if (!(
    submitted <= now &&
    now < expires &&
    expires - submitted <= 90 * 86400000 &&
    Date.parse(confirmation.reviewedAt) >= submitted &&
    Date.parse(confirmation.reviewedAt) <= now
  ))
    return undefined;
  // Read older snapshots through an allowlist. Never return fees or private notes to a client.
  if (hasPrice(confirmation.summary) || hasPrice(confirmation.summaryZh)) return undefined;
  const { billing, newPatients, confirmedAt, reviewedAt, expiresAt, summary, summaryZh } = confirmation;
  return {
    ...publicConditions(confirmation),
    billing,
    newPatients,
    confirmedAt,
    reviewedAt,
    expiresAt,
    summary,
    summaryZh,
  };
}

function hasPrice(value: string | undefined) {
  return /[$＄]|\bAUD\b|\d\s*(?:元|澳元|澳币|dollars?|cents?)/iu.test(value ?? "");
}

// Warm server instances can outlive an approval or website observation.
// Re-evaluate deadlines when returning a result, including before applying filters.
export function currentGP<T extends Clinic>(clinic: T, now = Date.now()): T {
  const old = clinic.gpEvidence;
  if (!old) return clinic;
  const expired = old.confirmation && !activeConfirmation(old.confirmation, now);
  const stale =
    old.checkedAt && now - Date.parse(old.checkedAt) >= 45 * 86400000 && (old.state !== "review" || !!old.policy);
  if (!expired && !stale) return clinic;
  const evidence: GPEvidence = {
    ...old,
    ...(expired ? { confirmation: undefined } : {}),
    ...(stale
      ? { state: "review", policy: undefined, conditions: undefined, hours: undefined, appointment: undefined }
      : {}),
  };
  const unrestricted = evidence.confirmation
    ? evidence.confirmation.billing === "all"
    : evidence.government && ["government_only", "consistent"].includes(evidence.state);
  return {
    ...clinic,
    gpEvidence: evidence,
    billingBadge: gpLabel(evidence, "en"),
    billingNote: gpNote(evidence, "en"),
    billingStatus: unrestricted ? "100_percent_bulk_billing" : "medicare_eligible_confirm_bulk_bill",
    ...(expired && old.confirmation?.newPatients !== "unknown" ? { acceptingNewPatients: undefined } : {}),
  };
}

export function applyGPFees(
  base: Clinic[],
  areas: SuburbSummary[],
  stats: DatasetStats,
  snapshot: Snapshot,
  confirmations: Record<string, ClinicConfirmation>,
  now = Date.now(),
) {
  const bySlug = new Map(
    snapshot.practices.flatMap((r) => [r.slug, ...(r.aliases || [])].map((s) => [s, r] as const)),
  );
  function annotate(c: Clinic): Clinic {
    if (c.category !== "gp") return c;
    const row = bySlug.get(c.slug);
    const matched =
      row &&
      row.postcode === c.postcode &&
      c.state === "VIC" &&
      (row.additional
        ? c.id === "practice-" + row.key
        : c.name.toLowerCase().trim() === row.name.toLowerCase().trim());
    const info = matched ? row : undefined;
    const confirmation = info && activeConfirmation(confirmations[info.key], now);
    const fresh =
      info?.checkedAt &&
      now >= Date.parse(info.checkedAt) - 86400000 &&
      now - Date.parse(info.checkedAt) < 45 * 86400000;
    const evidence: GPEvidence = {
      state: info?.checkedAt && !fresh ? "review" : (info?.state ?? "government_only"),
      government: info?.government ?? true,
      checkedAt: info?.checkedAt,
      feeUrl: info?.feeUrl,
      policy: fresh ? info?.policy : undefined,
      hours: fresh ? info?.hours : undefined,
      conditions:
        fresh && info?.state === "conditional" && info.prefill?.billing === "conditional" && info.policy
          ? { ...publicConditions(info.prefill), dvaGold: info.dvaGold }
          : undefined,
      confirmation,
    };
    const unrestricted = confirmation
      ? confirmation.billing === "all"
      : evidence.government && ["government_only", "consistent"].includes(evidence.state);
    return {
      ...c,
      gpEvidence: evidence,
      practiceKey: info?.key,
      billingStatus: unrestricted ? "100_percent_bulk_billing" : "medicare_eligible_confirm_bulk_bill",
      billingBadge: gpLabel(evidence, "en"),
      billingNote: gpNote(evidence, "en"),
      categoryLabel: "General practice",
      medicareProgram: "",
      verifiedAt: info?.government ? snapshot.governmentAsOf : c.verifiedAt,
      ...(confirmation && confirmation.newPatients !== "unknown"
        ? { acceptingNewPatients: confirmation.newPatients === "yes" }
        : {}),
    };
  }
  const clinics = base.map(annotate);
  const suburbs = areas.map((s) => ({ ...s }));
  const known = new Set(clinics.map((c) => c.slug));
  const local = new Map(suburbs.map((s) => [s.stateSlug + "/" + s.suburbSlug, s]));
  for (const r of snapshot.practices) {
    if (!r.additional || known.has(r.slug) || !r.website || !r.feeUrl || !r.lat || !r.lng || !r.suburb) continue;
    const suburbSlug = r.suburb
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const c = annotate({
      id: "practice-" + r.key,
      slug: r.slug,
      name: r.name,
      address: r.address,
      state: "VIC",
      lat: r.lat,
      lng: r.lng,
      suburb: r.suburb,
      postcode: r.postcode,
      suburbSlug,
      category: "gp",
      categorySlug: "bulk-billing-gp",
      categoryLabel: "General practice",
      phone: r.phone ?? null,
      website: r.website,
      bookingUrl: r.bookingUrl,
      bookingProvider: r.bookingUrl ? "HotDoc" : undefined,
      sourceName: "Clinic website",
      sourceUrl: r.feeUrl,
      medicareProgram: "",
      verifiedAt: r.checkedAt ?? snapshot.governmentAsOf,
      billingStatus: "medicare_eligible_confirm_bulk_bill",
      billingBadge: "Confirm fees",
      billingNote: "Confirm fees with the clinic.",
    });
    known.add(c.slug);
    clinics.push(c);
    const k = "vic/" + suburbSlug;
    if (!local.has(k)) {
      const s: SuburbSummary = {
        state: "VIC",
        stateName: "Victoria",
        stateSlug: "vic",
        suburb: r.suburb,
        suburbSlug,
        postcode: r.postcode,
        lat: r.lat,
        lng: r.lng,
        totalClinics: 0,
        gpCount: 0,
        uccCount: 0,
        mriCount: 0,
        petCount: 0,
        womensHealthCount: 0,
        mentalHealthCount: 0,
      };
      local.set(k, s);
      suburbs.push(s);
    }
    const s = local.get(k)!;
    s.gpCount++;
    s.totalClinics++;
  }
  return { clinics, suburbs, stats: directoryStats(clinics, suburbs, stats) };
}

// Recompute from the actual listings. Counting additions alone overstates the
// total when pending addresses and exact duplicate records are set aside.
export function directoryStats(clinics: Clinic[], suburbs: SuburbSummary[], stats: DatasetStats): DatasetStats {
  const byState: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  for (const c of clinics) {
    byState[c.state] = (byState[c.state] ?? 0) + 1;
    byCategory[c.category] = (byCategory[c.category] ?? 0) + 1;
  }
  const ordered = [...suburbs].sort((a, b) => b.totalClinics - a.totalClinics || a.suburb.localeCompare(b.suburb));
  return {
    ...stats,
    totalClinics: clinics.length,
    totalSuburbs: suburbs.length,
    total100PercentBulkBilling: clinics.filter((c) => c.billingStatus === "100_percent_bulk_billing").length,
    byState,
    byCategory,
    topSuburbs: ordered.slice(0, stats.topSuburbs.length),
    topVicSuburbs: ordered.filter((s) => s.state === "VIC").slice(0, stats.topVicSuburbs.length),
    topNswSuburbs: ordered.filter((s) => s.state === "NSW").slice(0, stats.topNswSuburbs.length),
    topQldSuburbs: ordered.filter((s) => s.state === "QLD").slice(0, stats.topQldSuburbs.length),
  };
}
