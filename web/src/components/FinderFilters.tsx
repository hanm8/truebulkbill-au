import { useId } from "react";
import {
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronDown,
  Languages,
  Users,
  X,
  IdCard,
  CalendarClock,
  UserRound,
} from "lucide-react";
import type { Locale } from "@/lib/i18n";
import type {
  BillingCounts,
  BillingOption,
  EvidenceOption,
  AgeOption,
  CardOption,
  DayOption,
} from "@/lib/gp-fees";
import { STATE_META } from "@/lib/states";

export const careTypes = [
  ["gp", "GP clinics", "家庭医生"],
  ["all", "All clinics", "全部诊所"],
  ["urgent-care", "Urgent care", "紧急护理 UCC"],
  ["mri-imaging", "MRI scans", "磁共振 MRI"],
  ["pet-imaging", "PET scans", "PET 扫描"],
  ["womens-health", "Women's health", "女性健康"],
  ["mental-health", "Mental health", "心理健康"],
] as const;

export const features = [
  ["onlineBookingOnly", "Online booking", "可在线预约", CalendarCheck],
  ["weekendOnly", "Open weekends", "周末营业", CalendarDays],
  ["newPatientsOnly", "Taking new patients", "接收新患者", Users],
  ["chineseOnly", "Mandarin or Cantonese", "普通话或粤语", Languages],
] as const;

const ageChoices = [
  ["", "Any age", "不限年龄", "Age", "年龄"],
  ["adult", "17 or older", "17 岁及以上", "17+", "17 岁+"],
  ["child", "Under 16", "未满 16 岁", "Under 16", "未满16岁"],
  ["age16", "16 years old", "刚满 16 至未满 17 岁", "Age 16", "16 岁"],
] as const;
const cardChoices = [
  ["", "Any card", "不限卡种", "Card", "卡种"],
  ["medicare", "Medicare only", "仅持 Medicare 卡", "Medicare", "Medicare"],
  ["pension", "Pensioner Concession Card", "养老金优惠卡", "Pension", "养老金卡"],
  ["healthCare", "Health Care Card", "Health Care Card 医疗优惠卡", "Health Care", "医疗优惠卡"],
  ["dva", "DVA Gold Card", "DVA 金卡", "DVA Gold", "DVA 金卡"],
] as const;
const dayChoices = [
  ["", "Any day", "不限日期", "When", "时间"],
  ["sat", "Saturday", "周六", "Saturday", "周六"],
  ["sun", "Sunday", "周日", "Sunday", "周日"],
] as const;
const sources = [
  ["", "All sources", "全部来源"],
  ["clinic", "Confirmed by clinic", "诊所官方确认"],
  ["matched", "Government + website agree", "政府和官网一致"],
  ["government", "Government listed", "政府名录收录"],
  ["website", "Clinic fee page available", "有诊所收费来源"],
] as const;
const fees = [
  ["all", "All GPs", "全部 GP"],
  ["general", "Bulk billing", "可免自付"],
  ["conditional", "Conditions", "有条件"],
  ["review", "Check first", "待确认"],
  ["private", "Fee", "需付费"],
] as const;

export type Filters = {
  category: string;
  state: string;
  radius: string;
  billing: BillingOption | "";
  age: AgeOption | "";
  card: CardOption | "";
  day: DayOption | "";
  evidence: EvidenceOption | "";
  newPatientsOnly: boolean;
  chineseOnly: boolean;
  weekendOnly: boolean;
  onlineBookingOnly: boolean;
};
export const defaults: Filters = {
  category: "gp",
  state: "",
  radius: "25",
  billing: "",
  age: "",
  card: "",
  day: "",
  evidence: "",
  newPatientsOnly: false,
  chineseOnly: false,
  weekendOnly: false,
  onlineBookingOnly: false,
};

export function updateFilters(old: Filters, next: Partial<Filters>): Filters {
  const value = { ...old, ...next };
  if (value.category !== "gp") {
    value.age = "";
    value.card = "";
    value.day = "";
    value.evidence = "";
    value.billing = "";
    value.newPatientsOnly = false;
  }
  if (next.day) value.weekendOnly = false;
  if (next.weekendOnly) value.day = "";
  // A prior billing category must not silently rule out the next person or day.
  if ("age" in next || "card" in next || "day" in next) value.billing = "";
  if (value.category === "gp" && old.category !== "gp") value.weekendOnly = false;
  return value;
}

// Both views must send identical filters. The request is POSTed, never used as a URL.
export function finderParams(filters: Filters, query: string, coords: { lat: number; lng: number } | null) {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.state) params.set("state", filters.state);
  for (const [key] of features) if (filters[key]) params.set(key, "true");
  for (const key of ["age", "card", "day", "billing", "evidence"] as const)
    if (filters[key]) params.set(key, filters[key]);
  if (coords) {
    params.set("lat", String(coords.lat));
    params.set("lng", String(coords.lng));
  }
  if (filters.radius === "local" && !coords) params.set("localOnly", "true");
  else params.set("radiusKm", filters.radius === "local" ? defaults.radius : filters.radius);
  return params;
}

type Props = { locale: Locale; filters: Filters; change: (next: Partial<Filters>) => void };
export function BillingBar({ locale, filters, change, counts }: { counts?: BillingCounts } & Props) {
  const zh = locale === "zh";
  const included = fees.filter(
    ([k]) => (k !== "private" && k !== "conditional") || counts?.[k] || filters.billing === k,
  );
  return (
    <div className="fee-tabs" role="group" aria-label={zh ? "收费方式" : "Billing type"}>
      {included.map(([k, en, cn]) => {
        const active = (filters.billing || "all") === k;
        return (
          <button
            key={k}
            type="button"
            aria-pressed={active}
            onClick={() => change({ billing: k === "all" || active ? "" : k })}
          >
            <span>{zh ? cn : en}</span>
            <strong>{counts ? counts[k].toLocaleString("en-AU") : "…"}</strong>
          </button>
        );
      })}
    </div>
  );
}

export function VisitPicker({ locale, filters, change }: Props) {
  const zh = locale === "zh";
  const pickers = [
    ["age", UserRound, "Patient age", "就诊人年龄", ageChoices],
    ["card", IdCard, "Medicare or concession card", "持卡类型", cardChoices],
    ["day", CalendarClock, "Appointment day", "就诊时间", dayChoices],
  ] as const;
  return (
    <div className="visit-options" role="group" aria-label={zh ? "免自付条件" : "Your GP visit"}>
      {pickers.map(([key, Icon, en, cn, choices]) => {
        const current = choices.find(([value]) => value === filters[key]) ?? choices[0];
        return (
          <label key={key} className={filters[key] ? "chosen" : undefined}>
            <Icon size={16} aria-hidden />
            <span aria-hidden>{current[zh ? 4 : 3]}</span>
            <ChevronDown size={13} aria-hidden />
            <select
              aria-label={zh ? cn : en}
              value={filters[key]}
              onChange={(e) => change({ [key]: e.target.value })}
            >
              {choices.map(([value, english, chinese]) => (
                <option key={value} value={value}>
                  {zh ? chinese : english}
                </option>
              ))}
            </select>
          </label>
        );
      })}
    </div>
  );
}

export function DistancePicker({ locale, filters, change, localArea }: Props & { localArea?: string }) {
  const zh = locale === "zh";
  return (
    <label className="filter-picker">
      <span className="visually-hidden">{zh ? "搜索范围" : "Search distance"}</span>
      <select value={filters.radius} onChange={(e) => change({ radius: e.target.value })}>
        {localArea && <option value="local">{zh ? "仅本区" : "Local only"}</option>}
        {[2, 5, 10, 20, 25, 50].map((k) => (
          <option value={String(k)} key={k}>
            {k}
            {zh ? " 公里" : " km"}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden size={16} />
    </label>
  );
}

export function RefinePanel({ locale, filters, change }: Props) {
  const zh = locale === "zh",
    id = useId(),
    gp = filters.category === "gp";
  return (
    <div className="refinements">
      <label className="refine-select">
        {zh ? "服务类型" : "Type of care"}
        <select value={filters.category} onChange={(e) => change({ category: e.target.value })}>
          {careTypes.map(([key, en, cn]) => (
            <option key={key} value={key}>
              {zh ? cn : en}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>{zh ? "预约与服务" : "Appointments"}</legend>
        {features
          .filter(([key]) => (key !== "newPatientsOnly" || gp) && (key !== "weekendOnly" || !gp))
          .map(([key, en, cn, Icon]) => (
            <label className="refine-check" key={key}>
              <Icon size={17} aria-hidden />
              {zh ? cn : en}
              <input
                type="checkbox"
                checked={filters[key]}
                onChange={(e) => change({ [key]: e.target.checked })}
              />
            </label>
          ))}
      </fieldset>
      {gp && (
        <fieldset>
          <legend>{zh ? "收费信息来源" : "Fee information"}</legend>
          {sources.map(([key, en, cn]) => (
            <label className="refine-check source-option" key={key}>
              <input
                type="radio"
                name={id + "source"}
                checked={filters.evidence === key}
                onChange={() => change({ evidence: key })}
              />
              {key === "clinic" && <BadgeCheck size={17} aria-hidden />}
              {zh ? cn : en}
            </label>
          ))}
          {filters.evidence === "clinic" && (
            <small>
              {zh
                ? "仅显示诊所提交并通过审核、仍在有效期内的更新。"
                : "Only current updates from the practice, reviewed by TrueBulkBill."}
            </small>
          )}
        </fieldset>
      )}
      <label className="refine-select">
        {zh ? "州或领地" : "State or territory"}
        <select value={filters.state} onChange={(e) => change({ state: e.target.value })}>
          <option value="">{zh ? "全澳" : "All Australia"}</option>
          {Object.values(STATE_META).map((s) => (
            <option key={s.code} value={s.code}>
              {s.code}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function activeRefinements(filters: Filters, locale: Locale) {
  const zh = locale === "zh";
  const chips: { key: string; text: string; clear: Partial<Filters> }[] = [];
  if (filters.category !== "gp") {
    const choice = careTypes.find(([key]) => key === filters.category)!;
    chips.push({ key: "category", text: choice[zh ? 2 : 1], clear: { category: "gp" } });
  }
  for (const [key, en, cn] of features)
    if (filters[key]) chips.push({ key, text: zh ? cn : en, clear: { [key]: false } });
  if (filters.radius !== defaults.radius) {
    const text =
      filters.radius === "local" ? (zh ? "仅本区" : "Local only") : filters.radius + (zh ? " 公里" : " km");
    chips.push({ key: "radius", text, clear: { radius: defaults.radius } });
  }
  if (filters.billing) {
    const choice = fees.find(([key]) => key === filters.billing)!;
    chips.push({ key: "billing", text: choice[zh ? 2 : 1], clear: { billing: "" } });
  }
  if (filters.evidence) {
    const choice = sources.find(([key]) => key === filters.evidence)!;
    chips.push({ key: "evidence", text: choice[zh ? 2 : 1], clear: { evidence: "" } });
  }
  if (filters.state) chips.push({ key: "state", text: filters.state, clear: { state: "" } });
  return chips;
}

export function ActiveRefinements({ filters, change, locale }: Props) {
  const chips = activeRefinements(filters, locale);
  if (!chips.length) return null;
  return (
    <div
      className="chips selected-criteria"
      role="group"
      aria-label={locale === "zh" ? "移除筛选条件" : "Remove filters"}
    >
      {chips.map(({ key, text, clear }) => (
        <button key={key} type="button" onClick={() => change(clear)}>
          <Check size={14} aria-hidden />
          {text}
          <X size={14} aria-hidden />
        </button>
      ))}
    </div>
  );
}
