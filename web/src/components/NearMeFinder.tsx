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
  Pencil,
  MapPin,
  X,
} from "lucide-react";
import { ClinicCard } from "./ClinicCard";
import {
  ActiveRefinements,
  activeRefinements,
  BillingBar,
  defaults,
  DistancePicker,
  finderParams,
  RefinePanel,
  updateFilters,
  VisitPicker,
} from "./FinderFilters";
import type { BillingCounts } from "@/lib/gp-fees";
import { ClinicMap, type MapClinic } from "./ClinicMap";
import type { ClinicWithDistance, PlaceLabel } from "@/lib/clinics";
import { localizeStateCapital, type Locale } from "@/lib/i18n";
import { STATE_META } from "@/lib/states";

interface Props {
  locale: Locale;
  stats?: { date: string; count: number; suburbs: number; sites?: number };
  context?: "eligibility" | "comparison" | "area";
  initial?: { query: string; result: Result };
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
type Result = {
  results: ClinicWithDistance[];
  total: number;
  resolvedLocation?: string;
  alternatives?: PlaceLabel[];
  postcodeAreas?: PlaceLabel[];
  approximate?: boolean;
  localArea?: string;
  localCount?: number;
  billingCounts?: BillingCounts;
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

export function NearMeFinder({ locale, stats, context, initial }: Props) {
  const zh = locale === "zh";
  const t = (en: string, cn: string) => (zh ? cn : en);
  const [query, setQuery] = useState(initial?.query ?? "");
  const compact = !!context;
  const [editingArea, setEditingArea] = useState(false);
  const [filters, setFilters] = useState(defaults);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [map, setMap] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [limit, setLimit] = useState(initial?.result.results.length || 36);
  const [result, setResult] = useState<Result>(initial?.result ?? { results: [], total: 0 });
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
  const browsing = !submit && !q && (compact || filters === defaults) && !coords;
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
  const gp = filters.category === "gp";
  const change = (next: Partial<typeof defaults>) => {
    stage.current = "refined";
    const key = Object.keys(next)[0];
    if (key !== "state" || next.state)
      track("filter_changed", {
        filter: key === "onlineBookingOnly" ? "booking" : key === "weekendOnly" ? "weekend" : "other",
        value: key === "onlineBookingOnly" || key === "weekendOnly" ? (next[key] ? "on" : "off") : undefined,
      });
    setFilters((old) => updateFilters(old, next));
    setLimit(36);
  };
  const edit = (value: string) => {
    stage.current = "typing";
    geoId.current++;
    setLocationError("");
    setLocating(false);
    setCoords(null);
    setFilters((old) =>
      old.radius === "local" || (coords && old.radius === "20") ? { ...old, radius: defaults.radius } : old,
    );
    setQuery(value);
    if (compact && !value.trim()) {
      setSubmit(0);
      setEditingArea(true);
    }
    setLimit(36);
    setHighlight(-1);
  };
  const showResults = () => {
    setSuggest(false);
    dialog.current?.close();
    setEditingArea(false);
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
        change({ state: "", radius: "20" });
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
    // Area pages include the closest practices in the initial HTML.
    if (
      !restoring.current &&
      initial &&
      !submit &&
      query === initial.query &&
      filters === defaults &&
      !coords &&
      limit === initial.result.results.length
    ) {
      setResult(initial.result);
      setError("");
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
        const params = finderParams(filters, query, coords);
        params.set("limit", String(limit));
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
  }, [query, filters, coords, limit, zh, submit, browsing, initial]);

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
    const params = finderParams(filters, query, coords);
    params.set("mode", "map");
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
    if (context === "area") setEditingArea(true);
    requestAnimationFrame(() => {
      const input = document.getElementById("clinic-search-input") as HTMLInputElement | null;
      input?.focus({ preventScroll: true });
      input?.select();
      input?.scrollIntoView({ block: "center" });
    });
  };
  const clearExtras = () => {
    stage.current = "refined";
    track("filters_cleared");
    setLimit(36);
    setFilters((old) => ({
      ...defaults,
      category: old.category,
      radius: old.radius,
    }));
  };
  const reset = () => {
    track("search_reset");
    stage.current = "refined";
    setFilters(coords ? { ...defaults, radius: "20" } : defaults);
    setLimit(36);
    setSuggest(false);
  };
  const controls = { filters, change, locale };
  const numSelected = activeRefinements(filters, locale).length;
  const pad = (n: number) => n.toLocaleString("en-AU");
  const specific =
    !!filters.billing ||
    !!filters.visitor ||
    !!filters.evidence ||
    filters.newPatientsOnly ||
    filters.weekendOnly ||
    filters.onlineBookingOnly ||
    filters.chineseOnly ||
    !!filters.state;
  const hasDistance = !!(result.resolvedLocation || coords);
  const clearLocation = () => {
    edit("");
    refine();
  };
  const date =
    stats &&
    new Intl.DateTimeFormat(zh ? "zh-CN" : "en-AU", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(stats.date));
  const number = pad;
  return (
    <section id="finder" className={compact ? "compact-finder" : undefined}>
      <div className="daylight" hidden={context === "area" && !editingArea && !browsing}>
        <div className="hero-split">
          <div className="welcome">
            {compact ? (
              <>
                <h2 className={context === "area" ? "visually-hidden" : "compact-title"}>
                  {t("Find a GP nearby", "查找附近的家庭医生")}
                </h2>
                {browsing && context !== "area" && (
                  <div className="start-options">
                    {context === "eligibility" ? (
                      <>
                        <span>{t("Who is visiting?", "就诊人")}</span>
                        <VisitPicker {...controls} />
                      </>
                    ) : (
                      <>
                        <span>{t("Show", "查找")}</span>
                        <select
                          aria-label={t("Billing type", "收费类型")}
                          value={filters.billing}
                          onChange={(e) => change({ billing: e.target.value as typeof filters.billing })}
                        >
                          <option value="">{t("All GP clinics", "全部家庭医生")}</option>
                          <option value="general">{t("Bulk billing listed", "列有全额结算")}</option>
                          <option value="conditional">{t("Conditional billing", "有条件全额结算")}</option>
                          <option value="review">{t("Check fees first", "收费待确认")}</option>
                        </select>
                      </>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <h1>{t("Find a bulk billing GP", "查找全额报销家庭医生")}</h1>
                <p>
                  {t(
                    "See which GPs list bulk billing, who qualifies and how to book.",
                    "按城区或邮编找诊所，查看收费条件和预约方式。",
                  )}
                </p>
              </>
            )}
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

          {!compact && (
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
                  {t("Independent directory · Government and clinic sources", "独立免费查询 · 政府名录与诊所公开信息")}
                </span>
              </figcaption>
            </figure>
          )}
        </div>
      </div>

      {stats && !compact && (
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
      )}
      <div className="directory" hidden={browsing && compact}>
        <aside className="finder-side">
          <div className="refine-heading">
            <h2>
              <SlidersHorizontal size={17} aria-hidden />
              {t("Filters", "筛选")}
            </h2>
            <button type="button" onClick={reset}>
              {t("Reset", "重置")}
            </button>
          </div>
          <RefinePanel {...controls} />
        </aside>
        <dialog ref={dialog} className="refine-dialog" aria-labelledby="refine-title">
          <div className="refine-heading">
            <h2 id="refine-title">{t("Filters", "筛选")}</h2>
            <button type="button" aria-label={t("Close filters", "关闭筛选")} onClick={() => dialog.current?.close()}>
              <X size={20} aria-hidden />
            </button>
          </div>
          <RefinePanel {...controls} />
          <div className="refine-footer">
            <button onClick={reset} type="button">
              {t("Reset", "重置")}
            </button>
            <button
              className="primary"
              type="button"
              onClick={() => {
                dialog.current?.close();
                results.current?.scrollIntoView({ block: "start" });
              }}
            >
              {loading
                ? t("Updating…", "更新中…")
                : result.alternatives?.length
                  ? t("Choose suburb", "选择城区")
                  : browsing || error
                    ? t("Done", "完成")
                    : zh
                      ? "查看 " + pad(result.total) + " 家诊所"
                      : result.total
                        ? "Show " + pad(result.total) + (result.total === 1 ? " clinic" : " clinics")
                        : "View results"}
            </button>
          </div>
        </dialog>
        <div className="results" ref={results} tabIndex={-1} onClickCapture={rememberResults}>
          {browsing ? (
            compact ? null : (
              <div className="city-start">
                <button type="button" className="open-refine start-refine" onClick={() => dialog.current?.showModal()}>
                  <SlidersHorizontal size={16} aria-hidden />
                  {t("Filters and care type", "筛选与服务类型")}
                </button>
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
            )
          ) : (
            <>
              <div className="resultbar search-summary">
                <div aria-live="polite" aria-atomic="true">
                  <div className="result-heading">
                    <h2>
                      {result.alternatives?.length
                        ? t("Choose your suburb", "请选择城区")
                        : loading && !result.total
                          ? t("Searching…", "搜索中…")
                          : zh
                            ? pad(result.total) + " 家诊所"
                            : pad(result.total) + (result.total === 1 ? " clinic" : " clinics")}
                    </h2>
                    <button type="button" className="edit-query" onClick={refine}>
                      <Pencil size={14} aria-hidden />
                      {context === "area" ? t("Change area", "更换区域") : t("Edit", "修改")}
                    </button>
                  </div>
                  <p>
                    {loading
                      ? t("Searching…", "搜索中…")
                      : error
                        ? t("Search unavailable", "搜索暂时不可用")
                        : result.alternatives?.length
                          ? t("Choose the area you mean.", "有多个匹配城区。")
                          : result.resolvedLocation ||
                            (coords
                              ? t("Near me", "我附近")
                              : query.trim() || filters.state || t("Across Australia", "全澳洲"))}
                    {!loading &&
                      !error &&
                      hasDistance &&
                      filters.radius !== "local" &&
                      (result.approximate
                        ? t(" · From postcode centre", " · 按邮编中心估算")
                        : coords
                          ? t(" · Nearest first", " · 距离从近到远")
                          : t(" · Nearest first", " · 按城区中心排序"))}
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
                <div className="postcode-choices" role="group" aria-label={t("Search from a suburb", "从城区中心搜索")}>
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
              {!result.alternatives?.length && (
                <>
                  {gp && <BillingBar {...controls} counts={loading ? undefined : result.billingCounts} />}
                  <div className="finder-tools">
                    {gp && <VisitPicker {...controls} />}
                    {hasDistance && <DistancePicker {...controls} localArea={result.localArea} />}
                    <button
                      type="button"
                      className="open-refine"
                      aria-haspopup="dialog"
                      onClick={() => dialog.current?.showModal()}
                    >
                      <SlidersHorizontal size={16} aria-hidden />
                      {t("Filters", "筛选")}
                      {numSelected > 0 && <b>{numSelected}</b>}
                    </button>
                    {(coords || (q && !result.resolvedLocation)) && (
                      <button
                        type="button"
                        className="edit-place"
                        aria-label={t("Clear location", "清除位置")}
                        onClick={clearLocation}
                      >
                        <X size={17} aria-hidden />
                      </button>
                    )}
                  </div>
                  <ActiveRefinements {...controls} />
                  {gp && !loading && !!result.total && (filters.visitor || filters.billing) && (
                    <p className="fee-context">
                      {filters.billing === "review"
                        ? t(
                            "Fees are unclear or sources disagree. Check your visit with reception.",
                            "收费范围不清或资料有出入，请先联系诊所。",
                          )
                        : filters.billing === "private"
                          ? t("Ask about the full fee and any Medicare rebate.", "请核对总费用和 Medicare 报销金额。")
                          : filters.visitor === "dva"
                            ? t(
                                "Only published DVA rules are included. Confirm your card and visit.",
                                "仅显示明确列出 DVA 条件的诊所，请核对卡种和服务。",
                              )
                            : filters.billing === "general"
                              ? t(
                                  "No extra restrictions listed for eligible Medicare GP visits. Confirm your appointment.",
                                  "名录未列出额外限制，请确认本次 Medicare 问诊资格。",
                                )
                              : filters.billing === "conditional"
                                ? t(
                                    "Eligibility may depend on your card, age, doctor or appointment time.",
                                    "是否适用取决于持卡类型、年龄、医生或就诊时段。",
                                  )
                                : t(
                                    "Includes general Medicare listings and policies for this group. Confirm your visit.",
                                    "包含普通 Medicare 全额结算记录和明确适用于所选人群的政策。请确认本次就诊。",
                                  )}
                    </p>
                  )}
                </>
              )}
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
                  <div className="empty empty-search" role="status">
                    {loading ? (
                      t("Looking for clinics…", "正在查找诊所…")
                    ) : error ? (
                      <>
                        {error}
                        <button onClick={showResults}>{t("Retry", "重试")}</button>
                      </>
                    ) : (
                      <>
                        <h3>
                          {filters.evidence === "clinic"
                            ? t("No clinic-confirmed updates here yet", "当前范围内暂无诊所官方确认")
                            : t("No clinics match this search", "没有符合这些条件的诊所")}
                        </h3>
                        <p>
                          {filters.evidence === "clinic"
                            ? t(
                                "You can still check independently collected fee information.",
                                "仍可查看政府名录和我们核对过的诊所官网信息。",
                              )
                            : specific
                              ? t(
                                  "Other clinics may offer this service without publishing the details.",
                                  "部分诊所没有公布具体条件，可放宽筛选后再核对。",
                                )
                              : t(
                                  "Try a broader area or search for a nearby suburb.",
                                  "请扩大搜索范围或试试附近城区。",
                                )}
                        </p>
                        {filters.evidence === "clinic" && (
                          <button onClick={() => change({ evidence: "" })}>
                            {t("See all sources", "查看全部来源")}
                          </button>
                        )}
                        {hasDistance && filters.radius !== "50" && (
                          <button
                            onClick={() =>
                              change({
                                radius: filters.radius === "local" ? "25" : Number(filters.radius) < 25 ? "25" : "50",
                              })
                            }
                          >
                            {filters.radius === "local"
                              ? t("Include nearby clinics", "查看附近诊所")
                              : Number(filters.radius) < 25
                                ? t("Expand to 25 km", "扩大至 25 公里")
                                : t("Expand to 50 km", "扩大至 50 公里")}
                          </button>
                        )}
                        {specific && (
                          <button onClick={clearExtras}>
                            {t("Clear filters, keep location", "保留位置并清除筛选")}
                          </button>
                        )}
                        <button onClick={refine}>{t("Change search", "修改搜索")}</button>
                      </>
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
