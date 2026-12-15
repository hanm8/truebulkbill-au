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
import type { Locale } from "@/lib/i18n";

interface Props {
  locale: Locale;
  stats?: { date: string; count: number; suburbs: number; sites?: number };
  context?: "eligibility" | "comparison" | "area";
  initial?: { query: string; result: Result; localOnly?: boolean };
}
const firstPage = 5;
type Result = {
  results: ClinicWithDistance[];
  total: number;
  resolvedLocation?: string;
  alternatives?: PlaceLabel[];
  postcodeAreas?: PlaceLabel[];
  approximate?: boolean;
  listingCentre?: boolean;
  localOutsideRadius?: boolean;
  addressOnly?: boolean;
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
  const [editingArea, setEditingArea] = useState(!initial);
  const [priorSearch, setPriorSearch] = useState<{
    query: string;
    coords: { lat: number; lng: number } | null;
    filters: typeof defaults;
    limit: number;
  } | null>(null);
  const [initialFilters] = useState(() => (initial?.localOnly ? { ...defaults, radius: "local" } : defaults));
  const [filters, setFilters] = useState(initialFilters);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [map, setMap] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [limit, setLimit] = useState(initial?.result.results.length || firstPage);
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
  // No national list or suburb-centre default before someone chooses a location.
  const browsing = editingArea;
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
    setEditingArea(false);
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
    setLimit(firstPage);
  };
  const edit = (value: string) => {
    stage.current = "typing";
    geoId.current++;
    setLocationError("");
    setLocating(false);
    setCoords(null);
    setFilters((old) => (old.radius === "local" ? { ...old, radius: defaults.radius } : old));
    setQuery(value);
    if (compact && !value.trim()) {
      setSubmit(0);
      setEditingArea(true);
    }
    setLimit(firstPage);
    setHighlight(-1);
  };
  const focusResults = () =>
    requestAnimationFrame(() => {
      results.current?.querySelector<HTMLElement>(".result-title")?.focus({ preventScroll: true });
      results.current?.scrollIntoView({ block: "start" });
    });
  const showResults = () => {
    geoId.current++;
    setLocating(false);
    setPriorSearch(null);
    setSuggest(false);
    dialog.current?.close();
    setEditingArea(false);
    setMap(false);
    setHighlight(-1);
    setLoading(true);
    setResult({ results: [], total: 0 });
    stage.current = "submitted";
    track("search_submitted");
    setSubmit((n) => n + 1);
    focusResults();
  };
  const cancelEdit = () => {
    if (!priorSearch) return;
    geoId.current++;
    setLocating(false);
    setLocationError("");
    setSuggest(false);
    setQuery(priorSearch.query);
    setCoords(priorSearch.coords);
    setFilters(priorSearch.filters);
    setLimit(priorSearch.limit);
    setPriorSearch(null);
    setEditingArea(false);
    stage.current = "refined";
    focusResults();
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
      document.getElementById("clinic-search-input")?.focus({ preventScroll: true });
      setSuggest(false);
      setLocationError(
        t("Location unavailable. Enter your suburb or postcode instead.", "无法获取定位，请输入城区或邮编。"),
      );
    };
    if (!navigator.geolocation) return failed();
    setError("");
    setLocationError("");
    setLocating(true);
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (id !== geoId.current) return;
          if (
            !Number.isFinite(coords.latitude) ||
            !Number.isFinite(coords.longitude) ||
            Math.abs(coords.latitude) > 90 ||
            Math.abs(coords.longitude) > 180
          )
            return failed();
          setLocating(false);
          track("location_resolved");
          setCoords({ lat: coords.latitude, lng: coords.longitude });
          setLimit(firstPage);
          setFilters((old) => ({ ...old, state: "", radius: defaults.radius }));
          setQuery("");
          setMap(false);
          showResults();
        },
        failed,
        { timeout: 8000 },
      );
    } catch {
      failed();
    }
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
      filters === initialFilters &&
      !coords &&
      limit === (initial.result.results.length || firstPage)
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
            if (next.addressOnly) setMap(false);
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
  }, [query, filters, coords, limit, zh, submit, browsing, initial, initialFilters]);

  // When Map view is active, fetch ALL matching clinic coordinates (mode=map) so cluster numbers match total 1:1
  useEffect(() => {
    if (!map || browsing || loading || !result.total) return;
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
  }, [map, query, filters, coords, submit, loading, result, browsing]);

  const refine = () => {
    track("search_edited");
    setPriorSearch({ query, coords, filters, limit });
    if (filters.state) setFilters((old) => ({ ...old, state: "" }));
    setEditingArea(true);
    requestAnimationFrame(() => {
      const input = document.getElementById("clinic-search-input") as HTMLInputElement | null;
      input?.focus({ preventScroll: true });
      input?.select();
      setSuggest(false);
      input?.scrollIntoView({ block: "center" });
    });
  };
  const clearExtras = () => {
    stage.current = "refined";
    track("filters_cleared");
    setLimit(firstPage);
    setFilters((old) => ({
      ...defaults,
      category: old.category,
      radius: old.radius,
    }));
  };
  const reset = () => {
    track("search_reset");
    stage.current = "refined";
    setFilters(defaults);
    setLimit(firstPage);
    setSuggest(false);
  };
  const controls = { filters, change, locale };
  const numSelected = activeRefinements(filters, locale).length;
  const pad = (n: number) => n.toLocaleString("en-AU");
  const specific =
    !!filters.billing ||
    !!filters.age ||
    !!filters.card ||
    !!filters.day ||
    !!filters.evidence ||
    filters.newPatientsOnly ||
    filters.weekendOnly ||
    filters.onlineBookingOnly ||
    filters.chineseOnly ||
    !!filters.state;
  const hasDistance = !!(result.resolvedLocation || coords);
  const areaOverride = !!initial && (query !== initial.query || !!coords);
  const ResultTitle = compact && !areaOverride ? "h2" : "h1";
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
    <section
      id="finder"
      className={compact ? "compact-finder" : undefined}
      data-other-area={areaOverride && !browsing ? "true" : undefined}
      data-area-refined={initial && filters !== initialFilters ? "true" : undefined}
    >
      <div className="daylight" hidden={!browsing}>
        <div className="hero-split">
          <div className="welcome">
            {compact ? (
              <>
                <h2 className={context === "area" ? "visually-hidden" : "compact-title"}>
                  {t("Find a GP nearby", "查找附近的家庭医生")}
                </h2>
              </>
            ) : (
              <>
                <h1>{t("Find a bulk billing GP near you", "找离我最近的家庭医生")}</h1>
                <p>
                  {t(
                    "See the closest clinics first, check who can get bulk billing and book or call.",
                    "按距离从近到远，查看免自付条件，直接预约或打电话。",
                  )}
                </p>
              </>
            )}
            <search className="nearby-search">
              {priorSearch && (
                <button className="cancel-location" type="button" onClick={cancelEdit}>
                  {t("Back to results", "返回上次结果")}
                </button>
              )}
              <button type="button" className="primary locate-first" onClick={locate} disabled={locating}>
                <LocateFixed size={20} aria-hidden />
                {locating
                  ? t("Finding your location…", "正在定位…")
                  : t("Use my location", "用我的位置找附近诊所")}
              </button>
              <div className="search-alternative">
                {t("or enter a suburb, postcode or clinic", "或输入城区、邮编或诊所名")}
              </div>
              <form
                className="searchline"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (choices[highlight]) choose(choices[highlight]);
                  else if (/^\d+$/.test(q) && q.length !== 4) {
                    document.getElementById("clinic-search-input")?.focus();
                    setSuggest(false);
                    setLocationError(t("Enter all 4 digits of your postcode.", "请输入完整的 4 位邮编。"));
                  } else if (q) showResults();
                  else document.getElementById("clinic-search-input")?.focus();
                }}
              >
                <div className="entry">
                  <label className="search-pin" htmlFor="clinic-search-input">
                    <MapPin size={21} aria-hidden />
                    <span className="visually-hidden">
                      {t("Suburb, postcode or clinic name", "城区、邮编或诊所名称")}
                    </span>
                  </label>
                  <input
                    id="clinic-search-input"
                    name="q"
                    type="search"
                    role="combobox"
                    value={query}
                    placeholder={t("Carnegie or 3163", "Carnegie 或 3163")}
                    required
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
                  {t(
                    "Independent directory · Government and clinic sources",
                    "独立免费查询 · 政府名录与诊所公开信息",
                  )}
                </span>
              </figcaption>
            </figure>
          )}
        </div>
      </div>

      {stats && !compact && browsing && (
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
      <div className="directory nearest-results" hidden={browsing}>
        <dialog ref={dialog} className="refine-dialog" aria-labelledby="refine-title">
          <div className="refine-heading">
            <h2 id="refine-title">{t("Filters", "筛选")}</h2>
            <button
              type="button"
              aria-label={t("Close filters", "关闭筛选")}
              onClick={() => dialog.current?.close()}
            >
              <X size={20} aria-hidden />
            </button>
          </div>
          <div className="refine-scroll">
            {gp && (
              <div className="refine-billing">
                <h3>{t("Bulk billing", "免自付情况")}</h3>
                <BillingBar {...controls} counts={result.billingCounts} />
              </div>
            )}
            {hasDistance && (
              <div className="refine-distance">
                <span>{t("Search distance", "搜索范围")}</span>
                <DistancePicker {...controls} localArea={result.localArea} />
              </div>
            )}
            <RefinePanel {...controls} />
          </div>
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
                    : !result.total
                      ? t("No matches · see options", "暂无匹配，查看其他选择")
                      : zh
                        ? "查看 " + pad(result.total) + " 家诊所"
                        : "Show " + pad(result.total) + (result.total === 1 ? " clinic" : " clinics")}
            </button>
          </div>
        </dialog>
        <div className="results" ref={results} onClickCapture={rememberResults}>
          {!browsing && (
            <>
              <div className="resultbar search-summary">
                <div aria-live="polite" aria-atomic="true">
                  <div className="result-heading">
                    <ResultTitle className="result-title" tabIndex={-1}>
                      {result.alternatives?.length
                        ? t("Choose your suburb", "请选择城区")
                        : loading && !result.total
                          ? t("Searching…", "搜索中…")
                          : result.addressOnly
                            ? t("Local listings", "本区诊所")
                            : hasDistance
                              ? gp
                                ? t("Nearest GPs", "最近的 GP")
                                : t("Nearest clinics", "附近诊所")
                              : t("Matching clinics", "搜索结果")}
                    </ResultTitle>
                    <button type="button" className="edit-query" onClick={refine}>
                      <Pencil size={14} aria-hidden />
                      {t("Change location", "换位置")}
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
                      (result.addressOnly
                        ? t(" · Check the street address before travelling", " · 出发前请核对地址")
                        : result.approximate
                          ? t(" · From postcode centre", " · 按邮编中心估算")
                          : coords
                            ? t(" · Straight-line distance", " · 按直线距离排序")
                            : result.listingCentre
                              ? t(" · Estimated from clinic locations", " · 按诊所分布估算")
                              : t(" · From suburb centre", " · 按城区中心估算"))}
                  </p>
                </div>
                {!result.addressOnly && (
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
                )}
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
              {!result.alternatives?.length && (
                <>
                  <div className="finder-tools">
                    {gp && <VisitPicker {...controls} />}
                    <button
                      type="button"
                      className="open-refine"
                      aria-haspopup="dialog"
                      onClick={() => dialog.current?.showModal()}
                    >
                      <SlidersHorizontal size={16} aria-hidden />
                      <span>{t("Filters", "筛选")}</span>
                      {numSelected > 0 && <b>{numSelected}</b>}
                    </button>
                  </div>
                  <ActiveRefinements {...controls} />
                  {gp &&
                    !loading &&
                    !!result.total &&
                    (filters.day || filters.card || filters.age || filters.billing) && (
                      <p className="fee-context">
                        {filters.day === "sat" || filters.day === "sun"
                          ? t(
                              "Only clinics listed as open that day. Check holiday hours separately.",
                              "仅列出当天有营业记录的诊所。公众假期请另行确认。",
                            )
                          : filters.card === "dva"
                            ? t("Check your DVA coverage and appointment type.", "请核实 DVA 保障范围及就诊类型。")
                            : filters.billing === "review"
                              ? t(
                                  "The rules are unclear. Call to check your visit.",
                                  "免自付条件不明确，请先致电核实。",
                                )
                              : t(
                                  "Check the conditions for your chosen doctor and time.",
                                  "请核对下方列出的医生和时段限制。",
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
                          {!hasDistance && /^\d{4}$/.test(q)
                            ? t("Check the postcode or try a suburb", "未找到这个邮编，请核对或改用城区名")
                            : filters.evidence === "clinic"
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
                        {result.localOutsideRadius && !specific && filters.radius !== "local" && (
                          <button onClick={() => change({ radius: "local" })}>
                            {t(
                              "See all clinics in " + result.localArea,
                              "查看 " + result.localArea + " 本区全部诊所",
                            )}
                          </button>
                        )}
                        {hasDistance && filters.radius !== "50" && (
                          <button
                            onClick={() =>
                              change({
                                radius:
                                  filters.radius === "local" ? "25" : Number(filters.radius) < 25 ? "25" : "50",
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
                    setLimit(Math.min(limit + firstPage, 120));
                  }}
                >
                  {t("Show more clinics", "显示更多诊所")} · {pad(result.results.length)} / {pad(result.total)}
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
