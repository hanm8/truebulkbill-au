"use client";
import { track } from "@/lib/track";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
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
import type { ClinicWithDistance, PlaceLabel } from "@/lib/clinics";
import { localizeStateCapital, type Locale } from "@/lib/i18n";
import { STATE_META } from "@/lib/states";

interface Props {
  locale: Locale;
  stats: { date: string; count: number; suburbs: number; sites?: number };
}
const cityPostcodes: Record<string, string> = {
  VIC: "3000",
  NSW: "2000",
  ACT: "2601",
  SA: "5000",
  NT: "0800",
  WA: "6000",
  QLD: "4000",
  TAS: "7000",
};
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
type Result = {
  results: ClinicWithDistance[];
  total: number;
  resolvedLocation?: string;
  alternatives?: PlaceLabel[];
  postcodeAreas?: PlaceLabel[];
  approximate?: boolean;
};

// The history entry only contains a random handle. Data lives in this document for
// a single return trip, never in the URL, cookies, sessionStorage or localStorage.
let lastResults:
  | {
      handle: string;
      expires: number;
      query: string;
      filters: typeof defaults;
      coords: { lat: number; lng: number } | null;
      limit: number;
      result: Result;
      scrollY: number;
    }
  | undefined;
let expiryTimer: number | undefined;

// Keep typed queries and precise coordinates out of request URLs and referrer logs.
function findClinics(params: URLSearchParams, signal: AbortSignal) {
  return fetch("/api/clinics", { method: "POST", body: params, signal, cache: "no-store" });
}

let localityRequest: Promise<PlaceLabel[]> | undefined;
function fetchLocalities() {
  // The same static file supplies suggestions for every visitor.
  localityRequest ??= fetch("/api/localities")
    .then((response) => {
      if (!response.ok) throw new Error("Area list unavailable");
      return response.json() as Promise<PlaceLabel[]>;
    })
    .catch(() => {
      localityRequest = undefined;
      return [];
    });
  return localityRequest;
}

export function NearMeFinder({ locale, stats }: Props) {
  const zh = locale === "zh";
  const t = (en: string, cn: string) => (zh ? cn : en);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(defaults);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [map, setMap] = useState(false);
  const [expand, setExpand] = useState(false);
  const [limit, setLimit] = useState(36);
  const [result, setResult] = useState<Result>({ results: [], total: 0 });
  const [mapPins, setMapPins] = useState<MapClinic[] | null>(null);
  const [mapLoading, setMapLoading] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [locating, setLocating] = useState(false);
  const [submit, setSubmit] = useState(0);
  const [suggest, setSuggest] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const restoring = useRef(false);
  const geoId = useRef(0);
  const stage = useRef<"typing" | "submitted" | "refined" | "more">("typing");
  const results = useRef<HTMLDivElement>(null);
  const q = query
    .trim()
    .toLowerCase()
    .replace(/[,\s]+/g, " ");
  const browsing = !submit && !q && filters === defaults && !coords;
  function rememberResults(event: MouseEvent<HTMLDivElement>) {
    if (
      event.button ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.defaultPrevented ||
      loading ||
      !(event.target instanceof Element) ||
      !event.target.closest('a[href*="/clinic/"]')
    )
      return;
    try {
      const handle = crypto.randomUUID();
      window.history.replaceState({ ...window.history.state, finderHandle: handle }, "");
      window.clearTimeout(expiryTimer);
      lastResults = {
        handle,
        expires: Date.now() + 600000,
        query,
        filters,
        coords,
        limit,
        result,
        scrollY: window.scrollY,
      };
      expiryTimer = window.setTimeout(() => {
        lastResults = undefined;
      }, 600000);
    } catch {
      /* A browser without history access can still open the clinic. */
    }
  }
  useLayoutEffect(() => {
    const saved = lastResults;
    if (!saved || saved.handle !== window.history.state?.finderHandle || saved.expires <= Date.now()) return;
    window.clearTimeout(expiryTimer);
    lastResults = undefined;
    restoring.current = true;
    setQuery(saved.query);
    setFilters(saved.filters);
    setCoords(saved.coords);
    setLimit(saved.limit);
    setResult(saved.result);
    setSubmit(1);
    requestAnimationFrame(() => window.scrollTo({ top: saved.scrollY, behavior: "instant" }));
    track("results_restored");
  }, []);
  const [localities, setLocalities] = useState<PlaceLabel[]>([]);
  useEffect(() => {
    // Search and the server-side area picker still work if this file cannot load.
    if (suggest && !localities.length) void fetchLocalities().then(setLocalities);
  }, [suggest, localities.length]);
  const choices = useMemo(() => {
    if (!suggest || !q) return [];
    const full = /^\d{4}$/.test(q);
    const matches = localities.filter(
      ([name, state, postcode]) =>
        (!filters.state || filters.state === state) &&
        (postcode.startsWith(q) || `${name} ${state} ${postcode}`.toLowerCase().startsWith(q)),
    );
    if (full) return matches;
    return matches
      .sort(([a], [b]) => Number(b.toLowerCase() === q) - Number(a.toLowerCase() === q) || a.localeCompare(b))
      .slice(0, 6);
  }, [localities, q, filters.state, suggest]);
  useEffect(() => {
    if (highlight >= 0 && choices[highlight]) {
      document.getElementById("place-" + highlight)?.scrollIntoView({ block: "nearest" });
    }
  }, [highlight, choices]);
  const category = categories.find(([key]) => key === filters.category)!;
  const change = (next: Partial<typeof defaults>) => {
    stage.current = "refined";
    const key = Object.keys(next)[0];
    if (key !== "state" || next.state)
      track("filter_changed", {
        filter: key === "onlineBookingOnly" ? "booking" : key === "weekendOnly" ? "weekend" : "other",
        value: key === "onlineBookingOnly" || key === "weekendOnly" ? (next[key] ? "on" : "off") : undefined,
      });
    setFilters((old) => ({ ...old, ...next }));
    setLimit(36);
  };
  const edit = (value: string) => {
    stage.current = "typing";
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
    setLoading(true);
    stage.current = "submitted";
    track("search_submitted");
    setSubmit((n) => n + 1);
    results.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => results.current?.scrollIntoView({ block: "start" }));
  };
  const choose = ([name, state, postcode]: PlaceLabel, fromResults = false) => {
    track(fromResults ? "area_choice_selected" : "suggestion_selected");
    edit([name, state, postcode].join(" "));
    showResults();
  };
  const locate = () => {
    document.getElementById("clinic-search-input")?.blur();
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
    if (browsing) {
      setLoading(false);
      return;
    }
    if (restoring.current) {
      restoring.current = false;
      return;
    }
    const phase = stage.current;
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
          const response = await findClinics(params, abort.signal);
          if (!response.ok) throw new Error();
          const next: Result = await response.json();
          if (!abort.signal.aborted) {
            setResult(next);
            if (next.postcodeAreas && next.postcodeAreas.length > 1) track("area_choice_shown", { phase });
            if (next.alternatives?.length) track("area_choice_shown", { phase });
            else
              track("results_loaded", {
                phase,
                range:
                  next.total === 0
                    ? "zero"
                    : next.total === 1
                      ? "one"
                      : next.total <= 5
                        ? "2-5"
                        : next.total <= 20
                          ? "6-20"
                          : "21+",
              });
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
      query && phase === "typing" ? 220 : 0,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query, filters, coords, limit, zh, submit, browsing]);

  // When Map view is active, fetch ALL matching clinic coordinates (mode=map) so cluster numbers match total 1:1
  useEffect(() => {
    if (!map || loading || !result.total) return;
    if (result.total === result.results.length) {
      setMapPins(result.results);
      setMapLoading(false);
      return;
    }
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
    findClinics(params, abort.signal)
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
  }, [map, query, filters, coords, submit, loading, result]);

  const refine = () => {
    track("search_edited");
    const input = document.getElementById("clinic-search-input") as HTMLInputElement | null;
    input?.focus({ preventScroll: true });
    input?.select();
    input?.scrollIntoView({ block: "center" });
  };
  const clearExtras = () => {
    stage.current = "refined";
    track("filters_cleared");
    setLimit(36);
    setFilters((old) => ({
      ...defaults,
      category: old.category,
      bulkOnly: old.category === "gp" && old.bulkOnly,
    }));
  };
  const reset = () => {
    track("search_reset");
    stage.current = "refined";
    setFilters(defaults);
    setLimit(36);
    setExpand(false);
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
                    onFocus={() => {
                      track("search_started");
                      setSuggest(true);
                    }}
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
                        onClick={() => choose([name, state, postcode])}
                      >
                        <MapPin size={16} aria-hidden />
                        {name} {state}
                        <span>{postcode}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="submit"
                  className="primary"
                  onPointerDown={(e) => {
                    if (choices.length) e.preventDefault();
                  }}
                >
                  <Search size={18} aria-hidden />
                  {t("Search", "搜索")}
                </button>
                <button
                  type="button"
                  className="gps"
                  onClick={locate}
                  disabled={locating}
                  onPointerDown={(e) => {
                    if (choices.length) e.preventDefault();
                  }}
                >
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
            <picture>
              <source
                media="(max-width: 760px)"
                srcSet="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
              />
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
            </picture>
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
        <div className="results" ref={results} tabIndex={-1} onClickCapture={rememberResults}>
          {browsing ? (
            <div className="city-start">
              <h2 className="section-title font-bold">{t("Browse GPs by city", "按城市查找家庭医生")}</h2>
              <p>{t("See clinics within 25 km of the city centre.", "查看市中心周边 25 公里内的诊所。")}</p>
              <div>
                {Object.values(STATE_META).map(({ code, capital }) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      track("city_selected");
                      edit([capital, code, cityPostcodes[code]].join(" "));
                      showResults();
                    }}
                  >
                    {localizeStateCapital(code, capital, locale)}
                  </button>
                ))}
              </div>
              <button type="button" onClick={showResults}>
                {t("Browse all GPs", "浏览全澳家庭医生")} →
              </button>
            </div>
          ) : (
            <>
              <div className="resultbar">
                <div aria-live="polite" aria-atomic="true">
                  <h2>
                    {loading
                      ? t("Searching…", "搜索中…")
                      : result.alternatives?.length
                        ? t("Choose your suburb", "请选择城区")
                        : zh
                          ? number(result.total) + " 家诊所"
                          : number(result.total) + (result.total === 1 ? " clinic" : " clinics")}
                  </h2>
                  <p>
                    {loading
                      ? null
                      : result.alternatives?.length
                        ? t("Choose the area you mean.", "有多个匹配城区。")
                        : coords
                          ? t("Within 20 km of you", "您附近 20 公里内")
                          : result.resolvedLocation
                            ? result.resolvedLocation +
                              (result.approximate
                                ? t(" · 25 km from estimated centre", " · 邮编大致中心 25 公里内")
                                : t(" · 25 km from suburb centre", " · 城区中心 25 公里内"))
                            : filters.state || t("Across Australia", "全澳洲")}
                    {result.total > 0 &&
                      !loading &&
                      (zh
                        ? " · 显示 " + result.results.length + " 家"
                        : " · Showing " + result.results.length)}
                  </p>
                </div>
                <div className="switch">
                  <button
                    aria-pressed={!map}
                    onClick={() => {
                      track("view_changed", { mode: "list" });
                      setMap(false);
                    }}
                  >
                    <List size={17} aria-hidden />
                    {t("List", "列表")}
                  </button>
                  <button
                    aria-pressed={map}
                    onClick={() => {
                      if (!map) {
                        track("view_changed", { mode: "map" });
                        setMapLoading(true);
                        setMap(true);
                      }
                    }}
                  >
                    <MapIcon size={17} aria-hidden />
                    {t("Map", "地图")}
                  </button>
                </div>
              </div>
              {!loading && !choices.length && result.postcodeAreas && result.postcodeAreas.length > 1 && (
                <div
                  className="postcode-choices"
                  role="group"
                  aria-label={t("Search from a suburb", "从城区中心搜索")}
                >
                  {result.postcodeAreas.length <= 4 ? (
                    result.postcodeAreas.map((area) => (
                      <button key={area.join("-")} type="button" onClick={() => choose(area, true)}>
                        {area[0]}
                      </button>
                    ))
                  ) : (
                    <select
                      aria-label={t("Choose a suburb", "选择城区")}
                      value=""
                      onChange={(e) => {
                        const area = result.postcodeAreas?.[Number(e.target.value)];
                        if (area && e.target.value) choose(area, true);
                      }}
                    >
                      <option value="">
                        {t("Choose a suburb", "选择城区")} ({result.postcodeAreas.length})
                      </option>
                      {result.postcodeAreas.map((area, i) => (
                        <option value={i} key={area.join("-")}>
                          {area[0]}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
              <div className="chips" role="group" aria-label={t("Remove filters", "移除筛选条件")}>
                {filters.category !== "all" && (
                  <button
                    onClick={() =>
                      change({
                        category: "all",
                        bulkOnly: filters.category === "gp" ? false : filters.bulkOnly,
                      })
                    }
                  >
                    {t(category[1], category[2])}
                    <X />
                  </button>
                )}
                {features
                  .filter(
                    ([key]) =>
                      key !== "weekendOnly" &&
                      key !== "onlineBookingOnly" &&
                      filters[key] &&
                      !(key === "bulkOnly" && filters.category === "gp"),
                  )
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
                {((q && !result.resolvedLocation && !result.alternatives?.length) || coords) && (
                  <button onClick={() => edit("")}>
                    {coords ? t("Near me", "附近") : query}
                    <X />
                  </button>
                )}
              </div>
              <div className="fast-options">
                <button type="button" onClick={refine}>
                  {t("Edit search", "修改搜索")}
                </button>
                <button
                  type="button"
                  aria-pressed={filters.onlineBookingOnly}
                  onClick={() => change({ onlineBookingOnly: !filters.onlineBookingOnly })}
                >
                  {t("Online booking only", "仅可网约")}
                </button>
                <button
                  type="button"
                  aria-pressed={filters.weekendOnly}
                  onClick={() => change({ weekendOnly: !filters.weekendOnly })}
                >
                  {t("Weekends", "周末营业")}
                </button>
              </div>
              <div aria-busy={loading} inert={loading || locating} className="grid gap-4">
                {result.alternatives?.length ? (
                  <div className="area-choices">
                    {result.alternatives.map(([name, state, postcode]) => (
                      <button
                        key={name + state + postcode}
                        type="button"
                        onClick={() => {
                          choose([name, state, postcode], true);
                        }}
                      >
                        <MapPin size={17} aria-hidden /> {name}{" "}
                        <strong>
                          {state} {postcode}
                        </strong>
                      </button>
                    ))}
                  </div>
                ) : !result.results.length ? (
                  <div className="empty" role="status">
                    {error ||
                      t(
                        "No matches. Try another postcode or clear the filters.",
                        "未找到结果，请尝试其他邮编或清除筛选。",
                      )}
                    {error ? (
                      <button onClick={showResults}>{t("Retry", "重试")}</button>
                    ) : filters.onlineBookingOnly ||
                      filters.weekendOnly ||
                      filters.chineseOnly ||
                      filters.state ? (
                      <button onClick={clearExtras}>
                        {t("Keep search, clear extra filters", "保留搜索并清除附加筛选")}
                      </button>
                    ) : (
                      <button onClick={refine}>{t("Change search", "修改搜索")}</button>
                    )}
                  </div>
                ) : map && (loading || mapLoading) ? (
                  <div role="status" className="empty">
                    {t("Loading map…", "正在加载地图…")}
                  </div>
                ) : map ? (
                  <ClinicMap
                    clinics={mapPins ?? result.results}
                    locale={locale}
                    heightClass="h-[480px]"
                    autoLoad
                    onShowList={() => setMap(false)}
                  />
                ) : (
                  result.results.map((c) => <ClinicCard key={c.id} clinic={c} locale={locale} />)
                )}
              </div>
              {!map && result.total > limit && limit < 120 && (
                <button
                  className="more"
                  disabled={loading}
                  onClick={() => {
                    stage.current = "more";
                    track("more_requested");
                    setLimit(Math.min(limit + 36, 120));
                  }}
                >
                  {t("Show more clinics", "显示更多诊所")}
                </button>
              )}
              {!map && result.total > 120 && limit === 120 && (
                <p className="mt-4">
                  {t(
                    "Showing the first 120. Search a suburb to narrow the list.",
                    "仅显示前 120 家，请输入城区缩小范围。",
                  )}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
