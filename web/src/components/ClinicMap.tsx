"use client";

import { useEffect, useRef, useState } from "react";
import { Map as MapIcon, ChevronDown } from "lucide-react";
import { track } from "@/lib/track";
import type { Clinic, ClinicWithDistance } from "@/lib/clinics";
import { activeConfirmation, visitRules } from "@/lib/gp-fees";
import { formatClinicDistance } from "@/lib/clinic-distance";
import { localizeCategoryLabel, localizeClinicBadge, withLocale, type Locale } from "@/lib/i18n";

export type MapClinic = Pick<
  ClinicWithDistance,
  | "distanceKm"
  | "id"
  | "slug"
  | "name"
  | "category"
  | "categoryLabel"
  | "categorySlug"
  | "gpEvidence"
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
  /** When true (e.g. user already clicked "Map" tab), loads the map immediately without a second click. */
  autoLoad?: boolean;
  loading?: boolean;
  onShowList?: () => void;
}

const COLOR_BY_CATEGORY: Record<string, string> = {
  gp: "#0b5d47",
  "urgent-care": "#0284c7",
  "mri-imaging": "#7c3aed",
  "pet-imaging": "#9333ea",
  "womens-health": "#db2777",
  "mental-health": "#d97706",
};

function mapBillingLabel(c: MapClinic, locale: Locale) {
  const confirmation = activeConfirmation(c.gpEvidence?.confirmation, Date.now());
  const status = localizeClinicBadge(c as Clinic, locale);
  const label = c.distanceKm == null ? status : formatClinicDistance(c.distanceKm, locale) + " · " + status;
  if (!confirmation) return label;
  const date = new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-AU", {
    timeZone: "Australia/Melbourne", year: "numeric", month: "short", day: "numeric",
  }).format(new Date(confirmation.confirmedAt));
  return label + (locale === "zh" ? " · 诊所官方确认 " : " · Official clinic update ") + date;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// A map detail must answer the same question as its card. Always escape
// text from the clinic before placing it in either provider's HTML popup.
function mapConditions(c: MapClinic, locale: Locale) {
  if (c.category !== "gp") return "";
  const note = visitRules(c.gpEvidence).map((line) => line[locale]).join(locale === "zh" ? "" : " ");
  return '<p class="pin-policy">' + escapeHtml(note) + "</p>";
}

interface GMapGlobal {
  maps?: {
    Map: new (
      el: HTMLElement,
      opts: Record<string, unknown>,
    ) => {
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
  onShowList,
}: ClinicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<import("leaflet").Map | null>(null);
  const isZh = locale === "zh";

  const googleKey = (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "").trim();
  // A key alone must never turn on a billable map.
  const hasGoogleKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_ENABLED === "true" && googleKey.length > 0;
  const [tileError, setTileError] = useState(false);

  const [activated, setActivated] = useState(autoLoad);
  const [googleFailed, setGoogleFailed] = useState<boolean>(false);

  const valid = clinics.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng));
  // Focus the first five distance-ranked results while keeping every pin
  // available when zooming out. Never send the patient's point to the map.
  const focusNearby = autoLoad && valid.length > 5 && valid[0]?.distanceKm != null;
  const initialPins = focusNearby ? valid.slice(0, 5) : valid;
  const initialLat = centerLat ?? valid[0]?.lat ?? -28.0;
  const initialLng = centerLng ?? valid[0]?.lng ?? 134.5;
  const useGoogle = hasGoogleKey && !googleFailed;

  // Initialize Google Maps JS API when key is present & user activated map
  useEffect(() => {
    if (!activated || !useGoogle) return;
    let cancelled = false;
    const markers: { setMap: (m: unknown) => void }[] = [];

    const browser = window as unknown as { gm_authFailure?: () => void };
    const previous = browser.gm_authFailure;
    const fallback = () => {
      if (!cancelled) setGoogleFailed(true);
    };
    browser.gm_authFailure = fallback;
    const timer = window.setTimeout(fallback, 5000);

    async function initGoogle() {
      if (!containerRef.current) return;
      try {
        await loadGoogleMapsScript(googleKey, locale);
        if (cancelled || !containerRef.current) return;
        const w = window as unknown as { google?: GMapGlobal; gm_authFailure?: () => void };
        const gm = w.google?.maps;
        if (!gm) {
          setGoogleFailed(true);
          return;
        }

        const map = new gm.Map(containerRef.current, {
          center: { lat: initialLat, lng: initialLng },
          zoom: valid.length > 0 ? 11 : 4,
          mapTypeControl: false,
          streetViewControl: false,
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
                ? {
                    text: countText,
                    color: "#ffffff",
                    fontSize: members.length >= 100 ? "11px" : "12px",
                    fontWeight: "700",
                  }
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
                  const badge = escapeHtml(mapBillingLabel(c, locale));
                  return `<div style="padding:5px 0;border-bottom:1px solid #eef2f0;">
                    <b style="display:block;font-size:11px;color:${COLOR_BY_CATEGORY[c.category] || "#0b5d47"};">${badge}</b>
                    <a href="${href}" style="font-weight:700;font-size:13px;color:#122f2c;text-decoration:underline;">${escapeHtml(c.name)}</a>
                    ${clustered ? "" : mapConditions(c, locale)}
                    <div style="font-size:11.5px;color:#475569;">${escapeHtml(c.address)}${c.phone ? ` · ${escapeHtml(c.phone)}` : ""}</div>
                  </div>`;
                })
                .join("");
              infoWindow.setContent(
                `<div style="max-width:260px;max-height:220px;overflow-y:auto;">${
                  clustered
                    ? `<div style="font-weight:700;font-size:12px;margin-bottom:4px;color:#0b5d47;">${countText} ${isZh ? "家诊所" : "clinics"}</div>`
                    : ""
                }${itemsHtml}</div>`,
              );
              infoWindow.open({ anchor: marker, map });
            });
            markers.push(marker);
          }
        };

        for (const c of initialPins) bounds.extend({ lat: c.lat, lng: c.lng });
        if (valid.length > 1) map.fitBounds(bounds, 44);
        else if (valid.length === 1) {
          map.setCenter({ lat: valid[0].lat, lng: valid[0].lng });
          map.setZoom(14);
        }
        drawGoogleClusters();
        map.addListener("zoom_changed", drawGoogleClusters);
        map.addListener("tilesloaded", () => window.clearTimeout(timer));
      } catch {
        if (!cancelled) setGoogleFailed(true);
      }
    }

    initGoogle();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (browser.gm_authFailure === fallback) browser.gm_authFailure = previous;
      for (const m of markers) m.setMap(null);
    };
  }, [activated, useGoogle, googleKey, clinics, initialLat, initialLng, locale, isZh, focusNearby]);

  // Fallback: Leaflet + OpenStreetMap with exact O(N) spatial-grid clustering across ALL clinics
  useEffect(() => {
    if (!activated || useGoogle) return;
    let cancelled = false;
    setTileError(false);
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
        // The list can unmount this map while a zoom transition is pending.
        zoomAnimation: false,
      });

      leafletMapRef.current = map;
      if (valid.length > 1) {
        const bounds = L.latLngBounds(initialPins.map((c): [number, number] => [c.lat, c.lng]));
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
      } else if (valid.length === 1) {
        map.setView([valid[0].lat, valid[0].lng], 14);
      } else {
        map.setView([initialLat, initialLng], 4);
      }

      const cartoKey = process.env.NEXT_PUBLIC_CARTO_API_KEY?.trim();
      const osmAttribution =
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
      const useStandardTiles = () => {
        const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: osmAttribution,
          className: "standard-tiles",
          maxZoom: 18,
        });
        let loaded = false;
        tiles.on("tileload", () => {
          loaded = true;
          if (!cancelled) setTileError(false);
        });
        tiles.on("load", () => {
          if (!cancelled && !loaded) setTileError(true);
        });
        tiles.addTo(map);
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

          // Large clusters zoom in on click instead of rendering hundreds of links in a popup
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
            const safeBadge = escapeHtml(mapBillingLabel(c, locale));
            if (clustered) return '<a href="' + href + '">' + safeName + "<b>" + safeBadge + "</b></a>";
            const call = c.phone
              ? '<a data-action="call" href="tel:' + c.phone.replace(/[^+\d]/g, "") + '">' +
                (isZh ? "致电 " : "Call ") + escapeHtml(c.phone) + "</a>"
              : "";
            return (
              "<b>" + safeBadge + "</b>" +
              '<a class="pin-name" href="' + href + '">' + safeName + " →</a>" +
              escapeHtml(c.address) + mapConditions(c, locale) + call
            );
          });
          const heading = clustered ? "<strong>" + title + "</strong>" : "";
          marker.bindPopup(
            '<div class="popup' +
              (clustered ? " grouped" : "") +
              '">' +
              heading +
              entries.join("") +
              "</div>",
            {
              // Leave room for the zoom controls, including on narrow phones.
              maxWidth: Math.min(map.getSize().x - 64, 245),
              minWidth: 150,
              maxHeight: Math.max(140, map.getSize().y - 198),
              autoPanPaddingTopLeft: [8, 112],
              autoPanPaddingBottomRight: [8, 12] },
          );
        }
      }
      drawMarkers();
      map.on("zoomend", drawMarkers);
    }

    initLeaflet().catch(() => {
      if (!cancelled) setTileError(true);
    });
    return () => {
      cancelled = true;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [activated, useGoogle, clinics, initialLat, initialLng, locale, isZh, focusNearby]);

  const count = valid.length.toLocaleString("en-AU");
  const toggle = () => {
    track("view_changed", { mode: activated ? "list" : "map" });
    if (autoLoad && onShowList) onShowList();
    else setActivated(!activated);
  };
  return (
    <div className="clinic-map overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <button type="button" className="map-toggle" aria-expanded={activated} onClick={toggle}>
        <MapIcon size={18} aria-hidden />
        {activated ? (isZh ? "返回列表" : "Back to list") : isZh ? "查看地图" : "Show map"}
        <span>
          {loading
            ? isZh
              ? "正在加载…"
              : "Loading…"
            : isZh
              ? count + " 家诊所"
              : count + (valid.length === 1 ? " clinic" : " clinics")}
        </span>
        <ChevronDown size={17} aria-hidden />
      </button>
      {activated && (
        <>
          <div className="flex flex-wrap gap-3 px-4 pb-3 text-xs text-slate-600">
            {focusNearby && (
              <span>{isZh ? "地图先定位最近 5 家，缩小可看更多。" : "Centred on the nearest 5. Zoom out for more."}</span>
            )}
            {Object.entries(COLOR_BY_CATEGORY)
              .filter(([key]) => valid.some((c) => c.category === key))
              .map(([key, color]) => (
                <span key={key} className="flex items-center gap-2">
                  <i className="size-3 rounded-full" style={{ background: color }} />
                  {localizeCategoryLabel(valid.find((c) => c.category === key)! as Clinic, locale)}
                </span>
              ))}
          </div>
          {tileError && !useGoogle && (
            <p className="px-4 py-2 text-sm text-amber-900" role="status">
              {isZh
                ? "底图暂时无法加载。请返回列表查看诊所和联系方式。"
                : "Map tiles are unavailable. Return to the list for addresses and contact options."}
            </p>
          )}
          <div
            key={useGoogle ? "google" : "leaflet"}
            ref={containerRef}
            className={`${heightClass} w-full`}
            aria-label={isZh ? "全澳诊所地图" : "Map of clinics"}
          />
        </>
      )}
    </div>
  );
}
