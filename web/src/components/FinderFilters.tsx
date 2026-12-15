import { useId } from "react";
import { BadgeCheck, CalendarCheck, CalendarDays, Check, ChevronDown, Languages, Users, X } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import type { BillingCounts, BillingOption, EvidenceOption, VisitOption } from "@/lib/gp-fees";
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

const visitors = [
  ["", "Any patient", "不限人群"],
  ["child", "Child under 16", "未满 16 岁"],
  ["age16", "Child aged 16", "16 岁"],
  ["pension", "Pensioner card", "养老金优惠卡"],
  ["healthCare", "Health Care Card", "Health Care Card"],
  ["dva", "DVA Gold Card", "DVA 金卡"],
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
  ["general", "Bulk billing", "全额结算"],
  ["conditional", "Conditional", "有条件"],
  ["review", "Check first", "待确认"],
  ["private", "Private", "私人收费"],
] as const;

export type Filters = {
  category: string;
  state: string;
  radius: string;
  billing: BillingOption | "";
  visitor: VisitOption | "";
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
  visitor: "",
  evidence: "",
  newPatientsOnly: false,
  chineseOnly: false,
  weekendOnly: false,
  onlineBookingOnly: false,
};

export function updateFilters(old: Filters, next: Partial<Filters>): Filters {
  const value = { ...old, ...next };
  if (value.category !== "gp") {
    value.visitor = "";
    value.evidence = "";
    value.billing = "";
    value.newPatientsOnly = false;
  }
  return value;
}

// Both views must send identical filters. The request is POSTed, never used as a URL.
export function finderParams(filters: Filters, query: string, coords: { lat: number; lng: number } | null) {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.state) params.set("state", filters.state);
  for (const [key] of features) if (filters[key]) params.set(key, "true");
  for (const key of ["visitor", "billing", "evidence"] as const) if (filters[key]) params.set(key, filters[key]);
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
  const included = fees.filter(([k]) => k !== "private" || counts?.private || filters.billing === "private");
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
  return (
    <label className="filter-picker visit-picker">
      <span className="visually-hidden">{zh ? "就诊人资格" : "Who is visiting?"}</span>
      <select value={filters.visitor} onChange={(e) => change({ visitor: e.target.value as Filters["visitor"] })}>
        {visitors.map(([key, en, cn]) => (
          <option value={key} key={key}>
            {zh ? cn : en}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden size={16} />
    </label>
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
          .filter(([key]) => key !== "newPatientsOnly" || gp)
          .map(([key, en, cn, Icon]) => (
            <label className="refine-check" key={key}>
              <Icon size={17} aria-hidden />
              {zh ? cn : en}
              <input type="checkbox" checked={filters[key]} onChange={(e) => change({ [key]: e.target.checked })} />
            </label>
          ))}
        {filters.weekendOnly && gp && (
          <small>{zh ? "营业时间和周末收费需分别确认。" : "Weekend fees can differ. Check before booking."}</small>
        )}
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
