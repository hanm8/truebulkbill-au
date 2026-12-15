"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import type { ClinicWithDistance } from "@/lib/clinics";
import { localizeCategoryLabel, localizeClinicBadge, withLocale, type Locale } from "@/lib/i18n";

interface ClinicMapProps {
  clinics: ClinicWithDistance[];
  centerLat?: number;
  centerLng?: number;
  heightClass?: string;
  locale?: Locale;
  /** When true (e.g. user already clicked "Map" tab), loads Google Maps immediately without a second click. */
  autoLoad?: boolean;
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

// Minimal typed subset of Google Maps JS API loaded dynamically
interface GMapGlobal {
  maps?: {
    Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
      fitBounds: (b: unknown, pad?: number) => void;
      setCenter: (pos: { lat: number; lng: number }) => void;
      setZoom: (z: number) => void;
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
}: ClinicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<import("leaflet").Map | null>(null);
  const isZh = locale === "zh";

  const googleKey = (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "").trim();
  const hasGoogleKey = googleKey.length > 0;

  // Cost-guard: when Google Maps API key is configured, require an explicit user click unless autoLoad=true
  // (e.g. user already clicked the "Map" toggle in NearMeFinder). This protects the 10,000 free loads/mo quota!
  const [activated, setActivated] = useState<boolean>(!hasGoogleKey || autoLoad);
  const [googleFailed, setGoogleFailed] = useState<boolean>(false);

  const valid = clinics.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng));
  const initialLat = centerLat ?? valid[0]?.lat ?? -33.8688;
  const initialLng = centerLng ?? valid[0]?.lng ?? 151.2093;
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
          zoom: valid.length > 0 ? 12 : 4,
          mapTypeControl: false,
          streetViewControl: true,
          fullscreenControl: true,
          gestureHandling: "cooperative",
        });

        const infoWindow = new gm.InfoWindow();
        const bounds = new gm.LatLngBounds();
        const points = valid.slice(0, 120);

        for (const c of points) {
          const pos = { lat: c.lat, lng: c.lng };
          bounds.extend(pos);
          const color = COLOR_BY_CATEGORY[c.category] || "#0b5d47";
          const marker = new gm.Marker({
            position: pos,
            map,
            title: c.name,
            icon: {
              path: gm.SymbolPath.CIRCLE,
              scale: 9,
              fillColor: color,
              fillOpacity: 0.95,
              strokeColor: "#ffffff",
              strokeWeight: 2.5,
            },
          });

          const href = withLocale(locale, "/clinic/" + encodeURIComponent(c.slug));
          const mapsDir = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name} ${c.address}`)}`;
          const html = `<div class="popup" style="max-width:250px;padding:4px 2px;">
            <b style="display:block;font-size:11px;color:${color};margin-bottom:3px;">${escapeHtml(localizeClinicBadge(c, locale))}</b>
            <strong style="display:block;font-size:14px;color:#122f2c;margin-bottom:3px;">${escapeHtml(c.name)}</strong>
            <div style="font-size:12px;color:#475569;line-height:1.4;">${escapeHtml(c.address)}${c.phone ? `<br>${escapeHtml(c.phone)}` : ""}</div>
            <div style="margin-top:8px;display:flex;gap:10px;font-size:12px;font-weight:600;">
              <a href="${href}" style="color:#0b5d47;text-decoration:underline;">${isZh ? "详情与核验 →" : "Details &amp; fees →"}</a>
              <a href="${mapsDir}" target="_blank" rel="noreferrer" style="color:#475569;text-decoration:underline;">${isZh ? "导航" : "Directions"}</a>
            </div>
          </div>`;

          marker.addListener("click", () => {
            infoWindow.setContent(html);
            infoWindow.open({ anchor: marker, map });
          });
          markers.push(marker);
        }

        if (points.length > 1) map.fitBounds(bounds, 44);
        else if (points.length === 1) {
          map.setCenter({ lat: points[0].lat, lng: points[0].lng });
          map.setZoom(14);
        }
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

  // Fallback: Leaflet + OpenStreetMap (when no Google API key or Google quota cap reached)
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

      const points = valid.slice(0, 120);
      const bounds = points.map((c): [number, number] => [c.lat, c.lng]);
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
      else if (bounds.length) map.setView(bounds[0], 14);

      const layer = L.layerGroup().addTo(map);
      function drawMarkers() {
        layer.clearLayers();
        const groups: { x: number; y: number; members: ClinicWithDistance[] }[] = [];
        for (const c of points) {
          const { x, y } = map.project([c.lat, c.lng]);
          const group = groups.find((g) => Math.abs(g.x - x) < 52 && Math.abs(g.y - y) < 52);
          if (group) group.members.push(c);
          else groups.push({ x, y, members: [c] });
        }
        for (const { members } of groups) {
          const first = members[0];
          const clustered = members.length > 1;
          const title = clustered ? members.length + (isZh ? " 家诊所" : " clinics") : first.name;
          const color = clustered ? "#254b49" : COLOR_BY_CATEGORY[first.category] || "#0b5d47";
          const marker = L.marker([first.lat, first.lng], {
            title,
            icon: L.divIcon({
              className: clustered ? "pin cluster" : "pin",
              html: '<span style="background:' + color + '">' + (clustered ? members.length : "") + "</span>",
              iconSize: [48, 48],
              popupAnchor: [0, -14],
            }),
          }).addTo(layer);
          marker.getElement()?.setAttribute("aria-label", title);
          const entries = members.map((c) => {
            const href = withLocale(locale, "/clinic/" + encodeURIComponent(c.slug));
            const safeName = escapeHtml(c.name);
            const safeBadge = escapeHtml(localizeClinicBadge(c, locale));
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
            { maxWidth: Math.min(map.getSize().x - 64, 235), minWidth: 145, autoPanPadding: [8, 8] },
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
            {isZh ? "诊所地图" : "Clinic map"} · {Math.min(clinics.length, 120)}
          </strong>
          {useGoogle && activated && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              Google Maps
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-slate-600">
          {Object.entries(COLOR_BY_CATEGORY)
            .filter(([key]) => clinics.some((c) => c.category === key))
            .map(([key, color]) => (
              <span key={key} className="flex items-center gap-2">
                <i className="size-3 rounded-full" style={{ background: color }} />
                {localizeCategoryLabel(
                  clinics.find((c) => c.category === key)!,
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
                ? `点击加载 Google Maps 交互地图（${Math.min(clinics.length, 120)} 个诊所坐标）`
                : `Load interactive Google Map (${Math.min(clinics.length, 120)} clinic pins)`}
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
              href={externalGoogleMapsUrl}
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
