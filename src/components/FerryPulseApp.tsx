"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";

import DayToggle from "./DayToggle";
import DepartureBoard from "./DepartureBoard";
import FareCalculator from "./FareCalculator";
import Footer from "./Footer";
import Header from "./Header";
import LastFerryGuard from "./LastFerryGuard";
import RouteDirectory from "./RouteDirectory";
import TimetablePanel from "./TimetablePanel";
import WarningStrip from "./WarningStrip";
import type { FerryDataset } from "@/lib/ferry/types";
import {
  dayClassForDate,
  hktParts,
  resolveDayClass,
  type DayMode,
} from "@/lib/ferry/schedule";
import { REGION_ORDER } from "@/lib/ferry/route-order";
import { pick, type Lang } from "@/lib/ferry/i18n";

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[320px] w-full items-center justify-center rounded-2xl border border-white/10 bg-[#081726] text-[12px] text-slate-400 sm:h-[400px] lg:h-[520px]">
      Loading map…
    </div>
  ),
});

const FAV_KEY = "ferrypulse-hk:favorites";
const LANG_KEY = "ferrypulse-hk:lang";

export default function FerryPulseApp({ dataset }: { dataset: FerryDataset }) {
  const [nowMs, setNowMs] = useState(dataset.nowMs);
  const [routeId, setRouteId] = useState(dataset.routes[0]?.id ?? "");
  const [dirIndex, setDirIndex] = useState<0 | 1>(0);
  const [dayMode, setDayMode] = useState<DayMode>("auto");
  const [lang, setLang] = useState<Lang>("zh");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  // Tick the clock once mounted — first paint uses the server timestamp so
  // SSR and hydration agree exactly.
  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Restore preferences after mount (localStorage is client-only).
  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem(LANG_KEY);
      if (savedLang === "zh" || savedLang === "en") setLang(savedLang);
      const savedFav = window.localStorage.getItem(FAV_KEY);
      if (savedFav) {
        const parsed = JSON.parse(savedFav);
        if (Array.isArray(parsed)) setFavorites(parsed.filter((x) => typeof x === "string"));
      }
    } catch {
      /* ignore corrupt storage */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
    } catch {
      /* storage full / disabled */
    }
  }, [favorites, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(LANG_KEY, lang);
      document.documentElement.lang = lang === "zh" ? "zh-HK" : "en";
    } catch {
      /* ignore */
    }
  }, [lang, ready]);

  const routes = dataset.routes;
  const orderedRoutes = useMemo(
    () =>
      [...routes].sort(
        (a, b) => REGION_ORDER.indexOf(a.region) - REGION_ORDER.indexOf(b.region),
      ),
    [routes],
  );

  const route = routes.find((r) => r.id === routeId) ?? routes[0];
  const holidayDates = useMemo(() => new Set(dataset.holidays.map((h) => h.date)), [dataset.holidays]);

  const parts = hktParts(nowMs);
  const today = parts.date;
  const actualClass = dayClassForDate(today, holidayDates);
  const selectedClass = resolveDayClass(actualClass, dayMode);
  const holidayName = dataset.holidays.find((h) => h.date === today)?.name ?? null;

  const selectRoute = useCallback(
    (id: string) => {
      setRouteId(id);
      setDirIndex(0);
      if (typeof document !== "undefined") {
        const el = document.getElementById("board");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [],
  );

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }, []);

  if (!route) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center text-slate-200">
        未能載入渡輪資料，請稍後再試。 / Unable to load ferry data.
      </main>
    );
  }

  const dirOrigin = dirIndex === 0 ? route.from : route.to;
  const dirDest = dirIndex === 0 ? route.to : route.from;
  const activeFavorite = favorites.includes(route.id);

  return (
    <div className="relative min-h-screen chart-grid">
      <Header
        nowMs={nowMs}
        actualClass={actualClass}
        holidayName={holidayName}
        lang={lang}
        onLangChange={setLang}
        sources={dataset.sources}
        tdCapturedAt={dataset.tdCapturedAt}
      />

      <main className="mx-auto w-full max-w-[1360px] px-3 pb-14 pt-4 sm:px-5 lg:px-8">
        <WarningStrip warnings={dataset.warnings} warningSource={dataset.warningSource} lang={lang} />

        {/* ---------------------------------------------------------- */}
        {/* Route quick selector                                       */}
        {/* ---------------------------------------------------------- */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.18em] text-brass-300">
              {pick(lang, "揀航線", "Choose a route")}
            </h2>
            {favorites.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const firstFav = orderedRoutes.find((r) => favorites.includes(r.id));
                  if (firstFav) selectRoute(firstFav.id);
                }}
                className="text-[11px] font-semibold text-brass-200/90 underline-offset-2 hover:underline"
              >
                {pick(lang, `★ 我的最愛（${favorites.length}）`, `★ Favourites (${favorites.length})`)}
              </button>
            )}
          </div>
          <div className="scroll-strip flex gap-1.5 overflow-x-auto pb-1.5 sm:flex-wrap sm:overflow-x-visible sm:pb-0" data-testid="route-selector">
            {orderedRoutes.map((r) => {
              const active = r.id === route.id;
              const fav = favorites.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  data-testid={`route-chip-${r.id}`}
                  aria-pressed={active}
                  onClick={() => {
                    setRouteId(r.id);
                    setDirIndex(0);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[12px] font-semibold transition active:scale-95 ${
                    active
                      ? "border-brass-400 bg-brass-500 text-navy-950 shadow-brass"
                      : "border-white/12 bg-white/[0.04] text-slate-200 hover:border-brass-500/45 hover:bg-white/[0.08]"
                  }`}
                >
                  {fav && (
                    <span className={active ? "text-navy-900" : "text-brass-400"} aria-hidden="true">
                      ★
                    </span>
                  )}
                  {pick(lang, r.zh, r.en)}
                </button>
              );
            })}
          </div>
        </div>

        {/* ---------------------------------------------------------- */}
        {/* Split-flap departure board                                 */}
        {/* ---------------------------------------------------------- */}
        <div id="board" className="scroll-mt-[76px]">
          <DepartureBoard
            route={route}
            dirIndex={dirIndex}
            nowMs={nowMs}
            holidayDates={holidayDates}
            holidays={dataset.holidays}
            dayMode={dayMode}
            lang={lang}
            isFavorite={activeFavorite}
            onToggleFavorite={() => toggleFavorite(route.id)}
            onSwapDir={() => setDirIndex((d) => (d === 0 ? 1 : 0))}
          />
        </div>

        {/* ---------------------------------------------------------- */}
        {/* Return last-ferry guard                                    */}
        {/* ---------------------------------------------------------- */}
        <LastFerryGuard
          routes={orderedRoutes}
          boardRoute={route}
          boardDirIndex={dirIndex}
          nowMs={nowMs}
          holidayDates={holidayDates}
          lang={lang}
        />

        {/* ---------------------------------------------------------- */}
        {/* Map (left) + timetable & fare calculator (right)           */}
        {/* ---------------------------------------------------------- */}
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
            <div className="surface-card rounded-3xl p-3 sm:p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="text-[15px] font-extrabold text-navy-900">
                  {pick(lang, "航線及碼頭地圖", "Route & pier map")}
                  <span className="ml-2 text-[11px] font-medium text-slate-500">
                    {pick(lang, "點航線或碼頭即時切換", "Tap a route line or pier to switch")}
                  </span>
                </h2>
                <span className="rounded-full border border-navy-900/10 bg-navy-900/[0.05] px-2 py-0.5 text-[10px] font-bold text-navy-800">
                  Leaflet · OSM/Esri
                </span>
              </div>
              <RouteMap
                routes={orderedRoutes}
                activeRouteId={route.id}
                lang={lang}
                onSelect={(id) => {
                  setRouteId(id);
                  setDirIndex(0);
                }}
              />

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    {pick(lang, "起點碼頭", "Departure pier")}
                  </div>
                  <div className="mt-0.5 text-[13px] font-bold text-navy-900">{pick(lang, dirOrigin.zh, dirOrigin.en)}</div>
                  <div className="text-[11px] leading-snug text-slate-500">{pick(lang, dirOrigin.pierZh, dirOrigin.pierEn)}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    {pick(lang, "目的地", "Destination")}
                  </div>
                  <div className="mt-0.5 text-[13px] font-bold text-navy-900">{pick(lang, dirDest.zh, dirDest.en)}</div>
                  <div className="text-[11px] leading-snug text-slate-500">{pick(lang, dirDest.pierZh, dirDest.pierEn)}</div>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-navy-900/[0.04] px-3 py-2 text-[11.5px] text-slate-600">
                <span>
                  <span className="font-semibold text-navy-900">{pick(lang, "營運商：", "Operator: ")}</span>
                  {pick(lang, route.opZh, route.opEn)}
                </span>
                <span>
                  <span className="font-semibold text-navy-900">{pick(lang, "航程：", "Journey: ")}</span>
                  {pick(lang, route.journeyZh, route.journeyEn)}
                </span>
                {route.source.timetableStore === "sunferry" ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/25 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                    ✓ {pick(lang, "新渡輪官方時間表", "Sun Ferry official timetable")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-navy-900/15 bg-navy-900/[0.05] px-2 py-0.5 text-[10.5px] font-semibold text-navy-800">
                    {pick(lang, "運輸署時間表", "Transport Department timetable")}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
            <div className="surface-card min-w-0 rounded-3xl p-4 sm:p-5">
              <DayToggle
                dayMode={dayMode}
                onDayModeChange={setDayMode}
                actualClass={actualClass}
                selectedClass={selectedClass}
                todayDate={today}
                holidayName={holidayName}
                lang={lang}
              />
              <div className="perf-line my-4" />
              <TimetablePanel
                route={route}
                dirIndex={dirIndex}
                nowMs={nowMs}
                holidayDates={holidayDates}
                dayMode={dayMode}
                lang={lang}
              />
            </div>

            <FareCalculator key={route.id} route={route} dayClass={selectedClass} lang={lang} />
          </div>
        </div>

        <RouteDirectory
          ordered={orderedRoutes}
          activeId={route.id}
          nowMs={nowMs}
          holidayDates={holidayDates}
          lang={lang}
          favorites={favorites}
          onSelect={selectRoute}
          onToggleFavorite={toggleFavorite}
        />

        <Footer dataset={dataset} lang={lang} nowMs={nowMs} />
      </main>
    </div>
  );
}
