"use client";

import type { ClientRoute } from "@/lib/ferry/types";
import { upcomingSailings } from "@/lib/ferry/schedule";
import { DAY_LABEL, REGION_LABEL, formatHktDateShort, pick, type Lang } from "@/lib/ferry/i18n";

interface RouteDirectoryProps {
  ordered: ClientRoute[];
  activeId: string;
  nowMs: number;
  holidayDates: Set<string>;
  lang: Lang;
  favorites: string[];
  onSelect: (routeId: string) => void;
  onToggleFavorite: (routeId: string) => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function timeOf(m: number): string {
  return `${pad2(Math.floor((m % 1440) / 60))}:${pad2(m % 60)}`;
}

export default function RouteDirectory({
  ordered,
  activeId,
  nowMs,
  holidayDates,
  lang,
  favorites,
  onSelect,
  onToggleFavorite,
}: RouteDirectoryProps) {
  return (
    <section className="mt-6" data-testid="route-directory">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-cream">
            {pick(lang, "全港渡輪航線一覽", "All ferry routes")}
          </h2>
          <p className="text-[12px] text-slate-400">
            {pick(lang, `${ordered.length} 條路線 · 按今日實際班次自動計算下一班 · 點卡片即可切換登船板`, `${ordered.length} routes · next sailing computed for today · tap a card to load it on the board`)}
          </p>
        </div>
        <p className="text-[11px] text-slate-400">
          {pick(lang, "★ 收藏路線會即時同步", "★ favourites sync instantly")}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {ordered.map((r) => {
          const active = r.id === activeId;
          const fav = favorites.includes(r.id);
          const next = upcomingSailings(r, 0, nowMs, holidayDates, "auto", 1)[0] ?? null;
          const todayCls = next && next.today ? next.cls : null;
          return (
            <div
              key={r.id}
              className={`group relative flex flex-col gap-2 rounded-2xl border p-3.5 transition-all duration-200 ${
                active
                  ? "border-brass-400 bg-navy-800/90 shadow-brass"
                  : "border-white/10 bg-navy-900/60 hover:-translate-y-0.5 hover:border-brass-500/40 hover:bg-navy-800/70"
              }`}
              data-testid={`route-card-${r.id}`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelect(r.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                    <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: r.color }} />
                    {pick(lang, REGION_LABEL[r.region].zh, REGION_LABEL[r.region].en)}
                  </div>
                  <div className="mt-1 text-[15px] font-bold leading-snug text-cream">
                    {pick(lang, r.zh, r.en)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {pick(lang, r.opShortZh, r.opShortEn)}
                    {r.viaZh ? ` · ${pick(lang, r.viaZh, r.viaEn ?? "")}` : ""}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(r.id)}
                  aria-label={fav ? pick(lang, "取消收藏", "Remove favourite") : pick(lang, "收藏航線", "Add favourite")}
                  aria-pressed={fav}
                  data-testid={`favorite-${r.id}`}
                  className={`shrink-0 rounded-full border p-1.5 transition active:scale-90 ${
                    fav
                      ? "border-brass-400 bg-brass-500 text-navy-950"
                      : "border-white/15 bg-white/[0.04] text-slate-300 hover:border-brass-500/60 hover:text-brass-300"
                  }`}
                >
                  <svg viewBox="0 0 24 24" fill={fav ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" className="h-3.5 w-3.5" aria-hidden="true">
                    <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.1 6.6 20l1.1-6.1L3.2 9.6l6.1-.8L12 3.2z" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-navy-950/50 px-2.5 py-2">
                <div className="min-w-0">
                  <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    {pick(lang, "下一班（由起點開出）", "Next from origin")}
                  </div>
                  {next ? (
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5">
                      <span className="tabular font-mono text-lg font-bold leading-none text-cream">
                        {timeOf(next.s.m)}
                      </span>
                      {next.nextDay && <sup className="text-[9px] font-bold text-brass-300">+1</sup>}
                      <span className="text-[11px] text-brass-300">
                        {next.today
                          ? pick(lang, `${Math.max(1, next.minsUntil)} 分鐘後`, `in ${Math.max(1, next.minsUntil)} min`)
                          : `${formatHktDateShort(next.date, lang)}`}
                      </span>
                      {r.board === "dual" && (
                        <span
                          className={`rounded px-1 py-0.5 text-[9px] font-bold ${
                            next.s.k === "fast" ? "bg-brass-500 text-navy-950" : "bg-slate-200 text-navy-900"
                          }`}
                        >
                          {next.s.k === "fast" ? pick(lang, "快", "F") : pick(lang, "普", "O")}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="mt-0.5 text-[12px] text-slate-400">
                      {pick(lang, "暫無班次", "No sailings")}
                    </div>
                  )}
                </div>
                {todayCls && (
                  <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[9px] font-semibold text-slate-300">
                    {pick(lang, DAY_LABEL[todayCls].shortZh, DAY_LABEL[todayCls].shortEn)}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
                <span className="truncate">{pick(lang, r.journeyZh, r.journeyEn)}</span>
                <button
                  type="button"
                  onClick={() => onSelect(r.id)}
                  className="shrink-0 rounded-full border border-brass-500/40 px-2 py-0.5 text-[10px] font-bold text-brass-200 transition hover:bg-brass-500/15"
                >
                  {pick(lang, "睇班次 →", "View →")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
