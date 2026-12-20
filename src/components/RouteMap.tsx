"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";

import type { ClientRoute, StopInfo } from "@/lib/ferry/types";
import { pick, type Lang } from "@/lib/ferry/i18n";

interface RouteMapProps {
  routes: ClientRoute[];
  activeRouteId: string;
  lang: Lang;
  onSelect: (routeId: string) => void;
}

const HK_CENTER: [number, number] = [22.272, 114.078];
const INITIAL_ZOOM = 11;

/** Quadratic curve between two piers so sea routes read like a chart line. */
function curvedPath(a: [number, number], b: [number, number]): [number, number][] {
  const [lat1, lng1] = a;
  const [lat2, lng2] = b;
  const mx = (lat1 + lat2) / 2;
  const my = (lng1 + lng2) / 2;
  const dx = lat2 - lat1;
  const dy = lng2 - lng1;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  // perpendicular offset ~12% of distance
  const ox = (-dy / len) * len * 0.12;
  const oy = (dx / len) * len * 0.12;
  const cx = mx + ox;
  const cy = my + oy;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const u = 1 - t;
    pts.push([u * u * lat1 + 2 * u * t * cx + t * t * lat2, u * u * lng1 + 2 * u * t * cy + t * t * lng2]);
  }
  return pts;
}

function routePath(route: ClientRoute): [number, number][] {
  if (route.mapPts && route.mapPts.length >= 2) return route.mapPts;
  return curvedPath([route.from.lat, route.from.lng], [route.to.lat, route.to.lng]);
}

function MapFocus({ activeRoute }: { activeRoute: ClientRoute }) {
  const map = useMap();
  useEffect(() => {
    const pts = routePath(activeRoute);
    const bounds = L.latLngBounds(pts.map((p) => [p[0], p[1]] as [number, number]));
    // Focus the two terminals (plus waypoints) with comfortable padding.
    map.flyToBounds(bounds.pad(0.22), { maxZoom: 13, duration: 0.7 });
  }, [activeRoute, map]);
  return null;
}

function stopIcon(kind: "normal" | "active", letter: string) {
  return L.divIcon({
    className: "",
    html: `<div class="pier-pin ${kind === "active" ? "pier-active" : ""}" style="width:${
      kind === "active" ? 28 : 18
    }px;height:${kind === "active" ? 28 : 18}px;font-size:${
      kind === "active" ? 12 : 9
    }px">${letter}</div>`,
    iconSize: kind === "active" ? [28, 28] : [18, 18],
    iconAnchor: kind === "active" ? [14, 14] : [9, 9],
  });
}

export default function RouteMap({ routes, activeRouteId, lang, onSelect }: RouteMapProps) {
  const active = routes.find((r) => r.id === activeRouteId) ?? routes[0];

  const stops = useMemo(() => {
    const map = new Map<string, { stop: StopInfo; routes: ClientRoute[] }>();
    for (const r of routes) {
      for (const s of [r.from, r.to]) {
        const existing = map.get(s.id);
        if (existing) {
          if (!existing.routes.includes(r)) existing.routes.push(r);
        } else {
          map.set(s.id, { stop: s, routes: [r] });
        }
      }
    }
    return Array.from(map.values());
  }, [routes]);

  if (!active) return null;

  const activeStops = new Set([active.from.id, active.to.id]);
  const activePts = routePath(active);

  return (
    <div className="relative h-[320px] w-full overflow-hidden rounded-2xl border border-navy-900/10 bg-[#081726] sm:h-[400px] lg:h-[520px]">
      <MapContainer
        center={HK_CENTER}
        zoom={INITIAL_ZOOM}
        scrollWheelZoom={false}
        zoomControl
        attributionControl
        className="h-full w-full"
      >
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
          attribution='Tiles &copy; <a href="https://www.esri.com/">Esri</a> — Esri, DeLorme, HERE'
          maxZoom={16}
        />
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
          maxZoom={16}
          opacity={0.85}
        />
        <MapFocus activeRoute={active} />

        {/* Faint network of every other route */}
        {routes
          .filter((r) => r.id !== active.id)
          .map((r) => (
            <Polyline
              key={`ghost-${r.id}`}
              positions={routePath(r)}
              pathOptions={{
                color: "#7fa6c9",
                weight: 1.4,
                opacity: 0.28,
                dashArray: "4 6",
              }}
              eventHandlers={{ click: () => onSelect(r.id) }}
            />
          ))}

        {/* Active route line (brass / route colour) */}
        <Polyline
          positions={activePts}
          pathOptions={{
            color: active.color,
            weight: 4,
            opacity: 0.95,
            lineCap: "round",
            className: "route-line-animated",
          }}
        />

        {/* Intermediate waypoints for multi-stop routes */}
        {(active.mapPts ?? []).slice(1, -1).map((pt, i) => (
          <Marker key={`wp-${i}`} position={pt} icon={stopIcon("normal", "·")} interactive={false} />
        ))}

        {stops.map(({ stop, routes: serving }) => {
          const isActive = activeStops.has(stop.id);
          const isHome = stop.id === active.from.id || stop.id === active.to.id;
          return (
            <Marker
              key={stop.id}
              position={[stop.lat, stop.lng]}
              icon={stopIcon(isActive ? "active" : "normal", isActive ? (stop.id === active.from.id ? pick(lang, "起", "A") : pick(lang, "終", "B")) : "•")}
              zIndexOffset={isActive ? 500 : 0}
              eventHandlers={{
                click: () => {
                  if (!isActive) onSelect(serving[0].id);
                },
              }}
            >
              {isHome && (
                <Tooltip permanent direction="top" offset={[0, -14]} className="pier-label">
                  {pick(lang, stop.zh, stop.en)}
                </Tooltip>
              )}
              <Popup>
                <div className="min-w-[180px]">
                  <p className="text-[13px] font-bold text-navy-900">{pick(lang, stop.zh, stop.en)}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-600">{pick(lang, stop.pierZh, stop.pierEn)}</p>
                  <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {pick(lang, "途經航線", "Routes")}
                  </p>
                  <div className="mt-1 flex flex-col gap-1">
                    {serving.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onSelect(r.id)}
                        className="rounded-md px-2 py-1 text-left text-[11px] font-semibold transition hover:bg-navy-900/5"
                        style={{ color: r.id === active.id ? "#8e6a2a" : "#102b4e" }}
                      >
                        {pick(lang, r.zh, r.en)}
                      </button>
                    ))}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Legend chip */}
      <div className="pointer-events-none absolute left-3 top-3 z-[500] flex items-center gap-2 rounded-full border border-white/10 bg-navy-950/80 px-3 py-1.5 text-[11px] text-slate-200 backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: active.color }} />
        <span className="font-semibold">{pick(lang, active.zh, active.en)}</span>
        <span className="text-slate-400">·</span>
        <span className="text-slate-300">{pick(lang, "點地圖上碼頭轉線", "Tap a pier to switch route")}</span>
      </div>
    </div>
  );
}
