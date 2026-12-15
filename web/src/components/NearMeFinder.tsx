"use client";
import { track } from "@/lib/track";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  LocateFixed,
  Map as MapIcon,
  List,
  ShieldCheck,
  Building2,
  CircleCheck,
  SlidersHorizontal,
  ChevronDown,
  MapPin,
  X,
  Stethoscope,
  HeartPulse,
  ScanLine,
  Brain,
  Flower2,
  LayoutGrid,
} from "lucide-react";
import { ClinicCard } from "./ClinicCard";
import { ClinicMap, type MapClinic } from "./ClinicMap";
import type { ClinicWithDistance } from "@/lib/clinics";
import { withLocale, type Locale } from "@/lib/i18n";
import { STATE_META } from "@/lib/states";

interface Props {
  initialClinics: ClinicWithDistance[];
  initialTotal: number;
  locale: Locale;
  suburbs: [string, string, string][];
  stats: { date: string; count: number; suburbs: number; sites?: number };
}
const categories = [
  ["all", "All clinics", "全部诊所", LayoutGrid],
  ["gp", "Bulk billing GPs", "全额报销家庭医生", Stethoscope],
  ["urgent-care", "Urgent care", "紧急护理 UCC", HeartPulse],
  ["mri-imaging", "MRI scans", "磁共振 MRI", ScanLine],
  ["pet-imaging", "PET scans", "PET 扫描", ScanLine],
  ["womens-health", "Women's health", "女性健康", Flower2],
  ["mental-health", "Mental health", "心理健康", Brain],
] as const;
const features = [
  ["bulkOnly", "100% bulk billing", "仅显示全额报销"],
  ["chineseOnly", "Mandarin or Cantonese", "普通话或粤语"],
  ["weekendOnly", "Open weekends", "周末营业"],
  ["onlineBookingOnly", "Online booking", "可在线预约"],
] as const;
const defaults = {
  category: "gp",
  state: "",
  bulkOnly: true,
  chineseOnly: false,
  weekendOnly: false,
  onlineBookingOnly: false,
};
type Result = { results: ClinicWithDistance[]; total: number; resolvedLocation?: string };

export function NearMeFinder({ initialClinics, initialTotal, locale, suburbs, stats }: Props) {
  const zh = locale === "zh";
  const t = (en: string, cn: string) => (zh ? cn : en);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(defaults);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [map, setMap] = useState(false);
  const [expand, setExpand] = useState(false);
  const [limit, setLimit] = useState(initialClinics.length);
  const [result, setResult] = useState<Result>({ results: initialClinics, total: initialTotal });
  const [mapPins, setMapPins] = useState<MapClinic[] | null>(null);
  const [mapLoading, setMapLoading] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [locating, setLocating] = useState(false);
  const [submit, setSubmit] = useState(0);
  const [suggest, setSuggest] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const geoId = useRef(0);
  const results = useRef<HTMLDivElement>(null);
  const q = query.trim().toLowerCase();
  const choices =
    suggest && q
      ? suburbs
          .filter(
            ([name, state, postcode]) =>
              (!filters.state || filters.state === state) &&
              (name.toLowerCase().startsWith(q) || postcode.startsWith(q)),
          )
          .slice(0, 5)
      : [];
  const category = categories.find(([key]) => key === filters.category)!;
  const change = (next: Partial<typeof defaults>) => {
    const key = Object.keys(next)[0];
    if (key !== "state" || next.state) track("filter_changed", {
      filter:key==="onlineBookingOnly"?"booking":key==="weekendOnly"?"weekend":"other",
      value:key==="onlineBookingOnly" || key==="weekendOnly" ? (next[key]?"on":"off") : undefined
    });
    setFilters((old) => ({ ...old, ...next }));
    setLimit(36);
  };
  const edit = (value: string) => {
    geoId.current++;
    setLocationError("");
    setLocating(false);
    setCoords(null);
    setQuery(value);
    setLimit(36);
    setHighlight(-1);
  };
  const showResults = () => {
    setSuggest(false);
    setExpand(false);
    setHighlight(-1);
    track("search_submitted");
    setSubmit((n) => n + 1);
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: "start" });
  };
  const choose = ([name, state]: string[]) => {
    track("suggestion_selected");
    edit(name + " " + state);
    showResults();
  };
  const locate = () => {
    setSuggest(false);
    track("location_requested");
    const id = ++geoId.current;
    const failed = () => {
      if (id !== geoId.current) return;
      setLocating(false);
      track("location_failed");
      setLocationError(
        t("Location unavailable. Enter your suburb or postcode instead.", "无法获取定位，请输入城区或邮编。"),
      );
    };
    if (!navigator.geolocation) return failed();
    setError("");
    setLocationError("");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== geoId.current) return;
        setLocating(false);
        track("location_resolved");
        setCoords({ lat: coords.latitude, lng: coords.longitude });
        change({ state: "" });
        setQuery("");
        showResults();
      },
      failed,
      { timeout: 8000 },
    );
  };

  useEffect(() => {
    if (!submit && !query && filters === defaults && !coords && limit === initialClinics.length) {
      setLoading(false);
      setResult({results:initialClinics,total:initialTotal});
      return;
    }
    const abort = new AbortController();
    setLoading(true);
    setError("");
    const timer = window.setTimeout(
      async () => {
        const params = new URLSearchParams({ limit: String(limit) });
        if (query.trim()) params.set("q", query.trim());
        if (filters.category !== "all") params.set("category", filters.category);
        if (filters.state) params.set("state", filters.state);
        for (const [key] of features) if (filters[key]) params.set(key, "true");
        if (coords) {
          params.set("lat", String(coords.lat));
          params.set("lng", String(coords.lng));
          params.set("radiusKm", "20");
        }
        try {
          const response = await fetch("/api/clinics?" + params, { signal: abort.signal });
          if (!response.ok) throw new Error();
          const next: Result = await response.json();
          if (!abort.signal.aborted) {
            setResult(next);
            track("results_loaded", {range:next.total===0?"zero":next.total===1?"one":next.total<=5?"2-5":next.total<=20?"6-20":"21+"});
          }
        } catch {
          if (!abort.signal.aborted) {
            track("search_failed");
            setError(zh ? "暂时无法加载结果，请重新搜索。" : "Unable to load results. Please search again.");
            setResult({ results: [], total: 0 });
          }
        } finally {
          if (!abort.signal.aborted) setLoading(false);
        }
      },
      query ? 220 : 0,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query, filters, coords, limit, zh, submit, initialClinics, initialTotal]);

  // When Map view is active, fetch ALL matching clinic coordinates (mode=map) so cluster numbers match total 1:1
  useEffect(() => {
    if (!map) return;
    const abort = new AbortController();
    setMapPins(null);
    setMapLoading(true);
    const params = new URLSearchParams({ mode: "map" });
    if (query.trim()) params.set("q", query.trim());
    if (filters.category !== "all") params.set("category", filters.category);
    if (filters.state) params.set("state", filters.state);
    for (const [key] of features) if (filters[key]) params.set(key, "true");
    if (coords) {
      params.set("lat", String(coords.lat));
      params.set("lng", String(coords.lng));
      params.set("radiusKm", "20");
    }
    fetch("/api/clinics?" + params, { signal: abort.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((next: { results: MapClinic[] }) => {
        if (!abort.signal.aborted) setMapPins(next.results || []);
      })
      .catch(() => {
        if (!abort.signal.aborted) setMapPins(null);
      })
      .finally(() => {
        if (!abort.signal.aborted) setMapLoading(false);
      });
    return () => abort.abort();
  }, [map, query, filters, coords, submit]);

  const refine = () => {
    track("search_edited");
    const input = document.getElementById("clinic-search-input") as HTMLInputElement | null;
    input?.focus({preventScroll:true});
    input?.select();
    input?.scrollIntoView({block:"center"});
  };
  const clearExtras = () => {
    track("filters_cleared");
    setLimit(36);
    setFilters(old=>({...defaults, category:old.category, bulkOnly:old.category==="gp" && old.bulkOnly}));
  };
  const reset = () => {
    track("search_reset");
    edit("");
    setFilters({ ...defaults, category: "all", bulkOnly: false });
    setSuggest(false);
  };
  const date = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(stats.date));
  const number = (n: number) => n.toLocaleString("en-AU");
  return (
    <section id="finder">
      <div className="daylight">
        <div className="hero-split">
          <div className="welcome">
          <h1>{t("Find a bulk billing GP", "查找全额报销家庭医生")}</h1>
          <p>
            {t(
              "Search GPs, urgent care and Medicare imaging across Australia.",
              "查询全澳 Bulk Billing 诊所、紧急护理中心和 Medicare 影像检查。",
            )}
          </p>
          <search>
            <form
              className="searchline"
              onSubmit={(e) => {
                e.preventDefault();
                if (choices[highlight]) choose(choices[highlight]);
                else showResults();
              }}
            >
              <div className="entry">
                <label className="visually-hidden" htmlFor="clinic-search-input">
                  {t("Suburb, postcode or clinic name", "城区、邮编或诊所名称")}
                </label>
                <MapPin size={21} aria-hidden />
                <input
                  id="clinic-search-input"
                  name="q"
                  type="search"
                  role="combobox"
                  value={query}
                  placeholder={t("Suburb, postcode or clinic name", "输入英文城区名、邮编或诊所名称")}
                  spellCheck={false}
                  autoComplete="off"
                  enterKeyHint="search"
                  aria-autocomplete="list"
                  aria-controls="places"
                  aria-expanded={!!choices.length}
                  aria-activedescendant={choices[highlight] ? "place-" + highlight : undefined}
                  onChange={(e) => {
                    edit(e.target.value);
                    setSuggest(true);
                  }}
                  onFocus={() => {track("search_started");setSuggest(true)}}
                  onBlur={() => {
                    setSuggest(false);
                    setHighlight(-1);
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === "Escape" && suggest) {
                      e.preventDefault();
                      setSuggest(false);
                      setHighlight(-1);
                    }
                    if (choices.length && ["ArrowUp", "ArrowDown"].includes(e.key)) {
                      e.preventDefault();
                      setHighlight(
                        e.key === "ArrowDown"
                          ? (highlight + 1) % choices.length
                          : highlight <= 0
                            ? choices.length - 1
                            : highlight - 1,
                      );
                    }
                  }}
                />
                <ul
                  id="places"
                  role="listbox"
                  aria-label={t("Suburb suggestions", "城区建议")}
                  hidden={!choices.length}
                >
                  {choices.map(([name, state, postcode], i) => (
                    <li
                      key={i}
                      id={"place-" + i}
                      role="option"
                      aria-selected={highlight === i}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => choose([name, state])}
                    >
                      <MapPin size={16} aria-hidden />
                      {name} {state}
                      <span>{postcode}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button type="submit" className="primary">
                <Search size={18} aria-hidden />
                {t("Search", "搜索")}
              </button>
              <button type="button" className="gps" onClick={locate} disabled={locating}>
                <LocateFixed size={19} aria-hidden />
                {locating ? t("Locating…", "定位中…") : t("Near me", "定位附近")}
              </button>
            </form>
          </search>
          {locationError && (
            <p className="error" role="alert">
              {locationError}
            </p>
          )}
          </div>

          <figure className="hero-photo">
            <img
              src="/images/hero-au-clinic.jpg"
              alt={t(
                "Sunlit modern Australian family medical clinic reception with a doctor welcoming a family",
                "澳洲阳光现代家庭诊所前台，家庭医生正热情接待一家人",
              )}
              width={1200}
              height={900}
              fetchPriority="high"
            />
            <figcaption>
              <ShieldCheck size={15} aria-hidden />
              <span>
                {t(
                  "Independent directory · Public Dept of Health & Healthdirect data",
                  "独立免费查询 · 数据源自澳洲卫生部与 Healthdirect 公开数据",
                )}
              </span>
            </figcaption>
          </figure>
        </div>
      </div>

      <div className="byline">
        <div>
          <ShieldCheck aria-hidden />
          <span>
            {t("Dept of Health & Healthdirect", "澳洲卫生部与 Healthdirect")}
            <small>
              {t("Updated ", "更新于 ")}
              {date}
            </small>
          </span>
        </div>
        <div>
          <Building2 aria-hidden />
          <span>
            {zh
              ? number(stats.count) + " 家诊所 · " + number(stats.suburbs) + " 个城区"
              : number(stats.count) + " clinics · " + number(stats.suburbs) + " suburbs"}
            <small>
              {stats.sites != null &&
                (zh ? "已核查 " + number(stats.sites) + " 个网站" : number(stats.sites) + " sites checked")}
            </small>
          </span>
        </div>
        <div>
          <CircleCheck aria-hidden />
          <span>
            {t("Free to use", "免费查询")}
            <small>{t("No lead forms or hidden fees", "无需留资，无隐藏费用")}</small>
          </span>
        </div>
      </div>
      <div className="directory">
        <aside>
          <div className="filter-head">
            <h2>
              <SlidersHorizontal size={18} aria-hidden />
              {t("Filters", "筛选")}
            </h2>
            <button
              type="button"
              onClick={() => setExpand(!expand)}
              aria-expanded={expand}
              aria-controls="filters"
            >
              <SlidersHorizontal size={18} aria-hidden />
              {t("Filters", "筛选")}
              <ChevronDown size={15} aria-hidden />
            </button>
            <button type="button" onClick={reset}>
              {t("Reset filters", "清除筛选")}
            </button>
          </div>
          <div id="filters" className={expand ? "expanded" : ""}>
            <fieldset>
              <legend>{t("Type of care", "服务类型")}</legend>
              {categories.map(([key, en, cn, Icon]) => (
                <label key={key}>
                  <input
                    type="radio"
                    name="category"
                    checked={filters.category === key}
                    onChange={() => change({ category: key, bulkOnly: key === "gp" })}
                  />
                  <Icon size={17} aria-hidden />
                  {t(en, cn)}
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend>{t("Preferences", "其他偏好")}</legend>
              {features.map(([key, en, cn]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={filters[key]}
                    onChange={(e) => change({ [key]: e.target.checked })}
                  />
                  {t(en, cn)}
                </label>
              ))}
            </fieldset>
            <label htmlFor="state">{t("State or territory", "州或领地")}</label>
            <select
              value={filters.state}
              id="state"
              onChange={(e) => {
                edit(query);
                change({ state: e.target.value });
              }}
            >
              <option value="">{t("All Australia", "全澳")}</option>
              {Object.values(STATE_META).map((s) => (
                <option key={s.code}>{s.code}</option>
              ))}
            </select>
          </div>
        </aside>
        <div className="results" ref={results} tabIndex={-1}>
          <div className="resultbar">
            <div aria-live="polite" aria-atomic="true">
              <h2>
                {loading
                  ? t("Searching…", "搜索中…")
                  : zh
                    ? number(result.total) + " 家诊所"
                    : number(result.total) + (result.total === 1 ? " clinic" : " clinics")}
              </h2>
              <p>
                {coords
                  ? t("Within 20 km of you", "您附近 20 公里内")
                  : result.resolvedLocation
                    ? t("Within 25 km of ", "方圆 25 公里内 · ") + result.resolvedLocation
                    : filters.state || t("Across Australia", "全澳洲")}
                {result.total > 0 &&
                  !loading &&
                  (zh ? " · 显示 " + result.results.length + " 家" : " · Showing " + result.results.length)}
              </p>
            </div>
            <div className="switch">
              <button aria-pressed={!map} onClick={() => {track("view_changed",{mode:"list"});setMap(false)}}>
                <List size={17} aria-hidden />
                {t("List", "列表")}
              </button>
              <button aria-pressed={map} onClick={() => {track("view_changed",{mode:"map"});setMap(true)}}>
                <MapIcon size={17} aria-hidden />
                {t("Map", "地图")}
              </button>
            </div>
          </div>
          <div className="chips" role="group" aria-label={t("Remove filters", "移除筛选条件")}>
            {filters.category !== "all" && (
              <button
                onClick={() =>
                  change({ category: "all", bulkOnly: filters.category === "gp" ? false : filters.bulkOnly })
                }
              >
                {t(category[1], category[2])}
                <X />
              </button>
            )}
            {features
              .filter(([key]) => key !== "weekendOnly" && key !== "onlineBookingOnly" && filters[key] && !(key === "bulkOnly" && filters.category === "gp"))
              .map(([key, en, cn]) => (
                <button key={key} onClick={() => change({ [key]: false })}>
                  {t(en, cn)}
                  <X />
                </button>
              ))}
            {filters.state && (
              <button onClick={() => change({ state: "" })}>
                {filters.state}
                <X />
              </button>
            )}
            {(q || coords) && (
              <button onClick={() => edit("")}>
                {coords ? t("Near me", "附近") : query}
                <X />
              </button>
            )}
          </div>
          <div className="fast-options">
            <button type="button" onClick={refine}>{t("Edit search","修改搜索")}</button>
            <button type="button" aria-pressed={filters.onlineBookingOnly} onClick={()=>change({onlineBookingOnly:!filters.onlineBookingOnly})}>{t("Online booking only","仅可网约")}</button>
            <button type="button" aria-pressed={filters.weekendOnly} onClick={()=>change({weekendOnly:!filters.weekendOnly})}>{t("Weekends","周末营业")}</button>
          </div>
          <div aria-busy={loading} inert={loading || locating} className="grid gap-4">
            {!result.results.length ? (
              <div className="empty" role="status">
                {error ||
                  t(
                    "No matches. Try another postcode or clear the filters.",
                    "未找到结果，请尝试其他邮编或清除筛选。",
                  )}
                {error ? <button onClick={showResults}>{t("Retry","重试")}</button> :
                  (filters.onlineBookingOnly || filters.weekendOnly || filters.chineseOnly || filters.state) ?
                    <button onClick={clearExtras}>{t("Keep search, clear extra filters","保留搜索并清除附加筛选")}</button> :
                    <button onClick={refine}>{t("Change search","修改搜索")}</button>}
              </div>
            ) : map ? (
              <ClinicMap
                clinics={mapPins ?? result.results}
                locale={locale}
                heightClass="h-[480px]"
                autoLoad
                loading={mapLoading}
              />
            ) : (
              result.results.map((c) => <ClinicCard key={c.id} clinic={c} locale={locale} />)
            )}
          </div>
          {result.total > limit && limit < 120 && (
            <button className="more" disabled={loading} onClick={() => {track("more_requested");setLimit(Math.min(limit + 36, 120))}}>
              {t("Show more clinics", "显示更多诊所")}
            </button>
          )}
          {result.total > 120 && limit === 120 && (
            <p className="mt-4">
              {t(
                "Showing the first 120. Search a suburb to narrow the list.",
                "仅显示前 120 家，请输入城区缩小范围。",
              )}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
