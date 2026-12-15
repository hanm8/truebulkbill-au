"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import type { Clinic, ClinicWithDistance } from "@/lib/clinics";
import { localizeCategoryLabel, localizeClinicBadge, withLocale, type Locale } from "@/lib/i18n";

export type MapClinic = Pick<
  Clinic,
  | "id"
  | "slug"
  | "name"
  | "category"
  | "categoryLabel"
  | "categorySlug"
  | "billingStatus"
  | "billingBadge"
  | "address"
  | "suburb"
  | "state"
  | "postcode"
  | "phone"
  | "lat"
  | "lng"
>;

interface ClinicMapProps {
  clinics: (ClinicWithDistance | MapClinic)[];
  centerLat?: number;
  centerLng?: number;
  heightClass?: string;
  locale?: Locale;
  /** When true (e.g. user already clicked "Map" tab), loads Google Maps immediately without a second click. */
  autoLoad?: boolean;
  loading?: boolean;
}

const COLOR_BY_CATEGORY: Record<string, string> = {
  gp: "#0b5d47",
  "urgent-care": "#0284c7",
  "mri-imaging": "#7c3aed",
  "pet-imaging": "#9333ea",
  "womens-health": "#db2777",
  "mental-health": "#d97706",
};

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

interface GMapGlobal {
  maps?: {
    Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
      fitBounds: (b: unknown, pad?: number) => void;
      setCenter: (pos: { lat: number; lng: number }) => void;
      setZoom: (z: number) => void;
      getZoom: () => number | undefined;
      addListener: (evt: string, fn: () => void) => void;
    };
    Marker: new (opts: Record<string, unknown>) => {
      addListener: (evt: string, fn: () => void) => void;
      setMap: (m: unknown) => void;
    };
    InfoWindow: new (opts?: Record<string, unknown>) => {
      setContent: (html: string) => void;
      open: (opts: { anchor: unknown; map: unknown }) => void;
      close: () => void;
    };
    LatLngBounds: new () => {
      extend: (pos: { lat: number; lng: number }) => void;
    };
    SymbolPath: { CIRCLE: unknown };
  };
}

let googleMapsLoaderPromise: Promise<void> | null = null;

function loadGoogleMapsScript(apiKey: string, locale: Locale): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  const w = window as unknown as { google?: GMapGlobal; gm_authFailure?: () => void };
  if (w.google?.maps?.Map) return Promise.resolve();
  if (googleMapsLoaderPromise) return googleMapsLoaderPromise;

  googleMapsLoaderPromise = new Promise((resolve, reject) => {
    const lang = locale === "zh" ? "zh-CN" : "en-AU";
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&region=AU&language=${lang}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (w.google?.maps?.Map) resolve();
      else reject(new Error("Google Maps unavailable"));
    };
    script.onerror = () => reject(new Error("Failed to load Google Maps script"));
    document.head.appendChild(script);
  });

  return googleMapsLoaderPromise;
}

export function ClinicMap({
  clinics,
  centerLat,
  centerLng,
  heightClass = "h-[420px]",
  locale = "en",
  autoLoad = false,
  loading = false,
}: ClinicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<import("leaflet").Map | null>(null);
  const isZh = locale === "zh";

  const googleKey = (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "").trim();
  const hasGoogleKey = googleKey.length > 0;

  const [activated, setActivated] = useState<boolean>(!hasGoogleKey || autoLoad);
  const [googleFailed, setGoogleFailed] = useState<boolean>(false);

  const valid = clinics.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng));
  const initialLat = centerLat ?? valid[0]?.lat ?? -28.0;
  const initialLng = centerLng ?? valid[0]?.lng ?? 134.5;
  const useGoogle = hasGoogleKey && !googleFailed;

  // Initialize Google Maps JS API when key is present & user activated map
  useEffect(() => {
    if (!activated || !useGoogle) return;
    let cancelled = false;
    const markers: { setMap: (m: unknown) => void }[] = [];

    async function initGoogle() {
      if (!containerRef.current) return;
      try {
        await loadGoogleMapsScript(googleKey, locale);
        if (cancelled || !containerRef.current) return;
        const w = window as unknown as { google?: GMapGlobal; gm_authFailure?: () => void };
        w.gm_authFailure = () => {
          if (!cancelled) setGoogleFailed(true);
        };
        const gm = w.google?.maps;
        if (!gm) {
          setGoogleFailed(true);
          return;
        }

        const map = new gm.Map(containerRef.current, {
          center: { lat: initialLat, lng: initialLng },
          zoom: valid.length > 0 ? 11 : 4,
          mapTypeControl: false,
          streetViewControl: true,
          fullscreenControl: true,
          gestureHandling: "cooperative",
        });

        const infoWindow = new gm.InfoWindow();
        const bounds = new gm.LatLngBounds();

        // Spatial grid clustering in lat/lng space for Google Maps when zoomed out
        const drawGoogleClusters = () => {
          for (const m of markers) m.setMap(null);
          markers.length = 0;

          const zoom = map.getZoom() ?? 11;
          const cellDeg = zoom >= 15 ? 0 : 12 / Math.pow(2, zoom);
          const buckets = new Map<string, (ClinicWithDistance | MapClinic)[]>();

          for (const c of valid) {
            if (cellDeg === 0) {
              buckets.set(c.id, [c]);
            } else {
              const key = `${Math.floor(c.lat / cellDeg)}:${Math.floor(c.lng / cellDeg)}`;
              const arr = buckets.get(key);
              if (arr) arr.push(c);
              else buckets.set(key, [c]);
            }
          }

          for (const members of buckets.values()) {
            const clustered = members.length > 1;
            const avgLat = members.reduce((s, c) => s + c.lat, 0) / members.length;
            const avgLng = members.reduce((s, c) => s + c.lng, 0) / members.length;
            const first = members[0];
            const color = clustered ? "#1e4b45" : COLOR_BY_CATEGORY[first.category] || "#0b5d47";
            const countText = members.length.toLocaleString("en-AU");

            const marker = new gm.Marker({
              position: { lat: avgLat, lng: avgLng },
              map,
              title: clustered ? `${countText} ${isZh ? "家诊所" : "clinics"}` : first.name,
              label: clustered
                ? { text: countText, color: "#ffffff", fontSize: members.length >= 100 ? "11px" : "12px", fontWeight: "700" }
                : undefined,
              icon: {
                path: gm.SymbolPath.CIRCLE,
                scale: clustered ? (members.length >= 100 ? 19 : 16) : 9,
                fillColor: color,
                fillOpacity: 0.95,
                strokeColor: "#ffffff",
                strokeWeight: 2.5,
              },
            });

            marker.addListener("click", () => {
              if (clustered && members.length > 15 && zoom < 15) {
                const subBounds = new gm.LatLngBounds();
                for (const m of members) subBounds.extend({ lat: m.lat, lng: m.lng });
                map.fitBounds(subBounds, 48);
                return;
              }
              const itemsHtml = members
                .slice(0, 15)
                .map((c) => {
                  const href = withLocale(locale, "/clinic/" + encodeURIComponent(c.slug));
                  const badge = escapeHtml(localizeClinicBadge(c as Clinic, locale));
                  return `<div style="padding:5px 0;border-bottom:1px solid #eef2f0;">
                    <b style="display:block;font-size:11px;color:${COLOR_BY_CATEGORY[c.category] || "#0b5d47"};">${badge}</b>
                    <a href="${href}" style="font-weight:700;font-size:13px;color:#122f2c;text-decoration:underline;">${escapeHtml(c.name)}</a>
                    <div style="font-size:11.5px;color:#475569;">${escapeHtml(c.address)}${c.phone ? ` · ${escapeHtml(c.phone)}` : ""}</div>
                  </div>`;
                })
                .join("");
              infoWindow.setContent(
                `<div style="max-width:260px;max-height:220px;overflow-y:auto;">${
                  clustered ? `<div style="font-weight:700;font-size:12px;margin-bottom:4px;color:#0b5d47;">${countText} ${isZh ? "家诊所" : "clinics"}</div>` : ""
                }${itemsHtml}</div>`
              );
              infoWindow.open({ anchor: marker, map });
            });
            markers.push(marker);
          }
        };

        for (const c of valid) bounds.extend({ lat: c.lat, lng: c.lng });
        if (valid.length > 1) map.fitBounds(bounds, 44);
        else if (valid.length === 1) {
          map.setCenter({ lat: valid[0].lat, lng: valid[0].lng });
          map.setZoom(14);
        }
        drawGoogleClusters();
        map.addListener("zoom_changed", drawGoogleClusters);
      } catch {
        if (!cancelled) setGoogleFailed(true);
      }
    }

    initGoogle();
    return () => {
      cancelled = true;
      for (const m of markers) m.setMap(null);
    };
  }, [activated, useGoogle, googleKey, clinics, initialLat, initialLng, locale, isZh]);

  // Fallback: Leaflet + OpenStreetMap with exact O(N) spatial-grid clustering across ALL clinics
  useEffect(() => {
    if (!activated || useGoogle) return;
    let cancelled = false;
    async function initLeaflet() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }

      const map = L.map(containerRef.current, {
        scrollWheelZoom: false,
      }).setView([initialLat, initialLng], valid.length > 0 ? 11 : 4);

      const cartoKey = process.env.NEXT_PUBLIC_CARTO_API_KEY?.trim();
      const osmAttribution =
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
      const useStandardTiles = () => {
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: osmAttribution,
          className: "standard-tiles",
          maxZoom: 18,
        }).addTo(map);
      };
      if (cartoKey) {
        const voyager = L.tileLayer(
          "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=" +
            encodeURIComponent(cartoKey),
          {
            maxZoom: 18,
            attribution: osmAttribution + ' &copy; <a href="https://carto.com/attributions">CARTO</a>',
          },
        );
        voyager.once("tileerror", () => {
          if (cancelled) return;
          voyager.remove();
          useStandardTiles();
        });
        voyager.addTo(map);
      } else {
        useStandardTiles();
      }

      if (valid.length > 1) {
        const bounds = L.latLngBounds(valid.map((c): [number, number] => [c.lat, c.lng]));
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
      } else if (valid.length === 1) {
        map.setView([valid[0].lat, valid[0].lng], 14);
      }

      const layer = L.layerGroup().addTo(map);
      function drawMarkers() {
        layer.clearLayers();
        const zoom = map.getZoom();
        // Fast O(N) pixel-grid bucketing so 4,088 clinics cluster accurately in < 2ms
        const cellPx = 56;
        const buckets = new Map<string, (ClinicWithDistance | MapClinic)[]>();

        for (const c of valid) {
          const { x, y } = map.project([c.lat, c.lng], zoom);
          const key = `${Math.floor(x / cellPx)}:${Math.floor(y / cellPx)}`;
          const arr = buckets.get(key);
          if (arr) arr.push(c);
          else buckets.set(key, [c]);
        }

        for (const members of buckets.values()) {
          const first = members[0];
          const clustered = members.length > 1;
          const avgLat = clustered ? members.reduce((s, c) => s + c.lat, 0) / members.length : first.lat;
          const avgLng = clustered ? members.reduce((s, c) => s + c.lng, 0) / members.length : first.lng;
          const countLabel = members.length.toLocaleString("en-AU");
          const title = clustered ? countLabel + (isZh ? " 家诊所" : " clinics") : first.name;
          const color = clustered ? "#1e4b45" : COLOR_BY_CATEGORY[first.category] || "#0b5d47";
          const bigStyle =
            members.length >= 100
              ? `background:${color};width:44px;height:44px;font-size:0.76rem;`
              : `background:${color};`;

          const marker = L.marker([avgLat, avgLng], {
            title,
            icon: L.divIcon({
              className: clustered ? "pin cluster" : "pin",
              html: `<span style="${bigStyle}">${clustered ? countLabel : ""}</span>`,
              iconSize: [48, 48],
              popupAnchor: [0, -14],
            }),
          }).addTo(layer);
          marker.getElement()?.setAttribute("aria-label", title);

          // Large clusters zoom in smoothly on click instead of rendering hundreds of links in a popup
          if (clustered && members.length > 18 && zoom < 15) {
            marker.on("click", () => {
              const subBounds = L.latLngBounds(members.map((m): [number, number] => [m.lat, m.lng]));
              if (subBounds.getNorthEast().equals(subBounds.getSouthWest())) {
                map.setView([avgLat, avgLng], Math.min(zoom + 3, 16));
              } else {
                map.fitBounds(subBounds, { padding: [48, 48], maxZoom: 15 });
              }
            });
            continue;
          }

          const entries = members.slice(0, 25).map((c) => {
            const href = withLocale(locale, "/clinic/" + encodeURIComponent(c.slug));
            const safeName = escapeHtml(c.name);
            const safeBadge = escapeHtml(localizeClinicBadge(c as Clinic, locale));
            if (clustered) return '<a href="' + href + '">' + safeName + "<b>" + safeBadge + "</b></a>";
            return `<b>${safeBadge}</b><strong>${safeName}</strong>
              ${escapeHtml(c.address)}${c.phone ? "<br>" + escapeHtml(c.phone) : ""}
              <a href="${href}">${isZh ? "查看详情与费用反馈 →" : "Clinic details &amp; fees →"}</a>`;
          });
          const heading = clustered ? "<strong>" + title + "</strong>" : "";
          marker.bindPopup(
            '<div class="popup' +
              (clustered ? " grouped" : "") +
              '">' +
              heading +
              entries.join("") +
              "</div>",
            { maxWidth: Math.min(map.getSize().x - 64, 245), minWidth: 150, autoPanPadding: [8, 8] },
          );
        }
      }
      drawMarkers();
      map.on("zoomend", drawMarkers);
      leafletMapRef.current = map;
    }

    initLeaflet();
    return () => {
      cancelled = true;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [activated, useGoogle, clinics, initialLat, initialLng, locale, isZh]);

  const externalGoogleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    valid[0] ? `${valid[0].suburb} ${valid[0].state} ${valid[0].postcode} bulk billing clinic` : "Australia bulk billing gp"
  )}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white p-5 text-sm">
        <div className="flex items-center gap-2">
          <strong>
            {isZh ? "诊所地图" : "Clinic map"} · {loading ? (isZh ? "加载全部坐标中…" : "Loading pins…") : valid.length.toLocaleString("en-AU")}
          </strong>
          {useGoogle && activated && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              Google Maps
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-slate-600">
          {Object.entries(COLOR_BY_CATEGORY)
            .filter(([key]) => valid.some((c) => c.category === key))
            .map(([key, color]) => (
              <span key={key} className="flex items-center gap-2">
                <i className="size-3 rounded-full" style={{ background: color }} />
                {localizeCategoryLabel(
                  valid.find((c) => c.category === key)! as Clinic,
                  locale,
                )}
              </span>
            ))}
        </div>
      </div>

      {!activated ? (
        <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 bg-[#eff6f3] px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-xs ring-1 ring-emerald-200">
            <MapPin className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-base font-bold text-slate-900">
              {isZh
                ? `点击加载 Google Maps 交互地图（共 ${valid.length.toLocaleString("en-AU")} 家诊所）`
                : `Load interactive Google Map (${valid.length.toLocaleString("en-AU")} clinics)`}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {isZh
                ? "按需加载 Google Maps（带街景、商场与公交标注），不拖慢页面速度。"
                : "Loaded on demand with street view, transit & nearby landmarks for fast page speed."}
            </p>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setActivated(true)}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>{isZh ? "展开 Google 交互地图" : "Open Interactive Google Map"}</span>
            </button>
            <a
              data-action="directions" href={externalGoogleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              <span>{isZh ? "在 Google Maps App 中打开" : "Open in Google Maps"}</span>
            </a>
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          className={`${heightClass} w-full`}
          aria-label={isZh ? "全澳 Bulk Billing 诊所地图" : "Map of bulk billing clinics"}
        />
      )}
    </div>
  );
}
