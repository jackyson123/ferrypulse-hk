"use client";

import SplitFlap from "./SplitFlap";
import type { ClientRoute, DayClass, HolidayInfo, StopInfo } from "@/lib/ferry/types";
import type { DayMode, UpcomingSailing } from "@/lib/ferry/schedule";
import {
  countdownParts,
  dayClassForDate,
  hktParts,
  nextOfKind,
  resolveDayClass,
  todaySchedule,
  upcomingSailings,
} from "@/lib/ferry/schedule";
import {
  DAY_LABEL,
  KIND_LABEL,
  flagLabel,
  formatHktDateShort,
  pick,
  VISIBLE_FLAGS,
  type Lang,
} from "@/lib/ferry/i18n";

interface DepartureBoardProps {
  route: ClientRoute;
  dirIndex: 0 | 1;
  nowMs: number;
  holidayDates: Set<string>;
  holidays: HolidayInfo[];
  dayMode: DayMode;
  lang: Lang;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onSwapDir: () => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function countdownString(epochMs: number, nowMs: number): string {
  const { h, m, s } = countdownParts(epochMs, nowMs);
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

function timeOf(sailing: { m: number }): string {
  return `${pad2(Math.floor((sailing.m % 1440) / 60))}:${pad2(sailing.m % 60)}`;
}

function pierBadge(stop: StopInfo, lang: Lang): string {
  const zhMatch = stop.pierZh.match(/(\d+)\s*號碼頭/);
  if (zhMatch) return pick(lang, `${zhMatch[1]} 號碼頭`, `Pier ${zhMatch[1]}`);
  return pick(lang, "渡輪碼頭", "Ferry pier");
}

function dayTag(us: UpcomingSailing, today: string, lang: Lang): string | null {
  if (us.date === today) return null;
  return pick(lang, `${formatHktDateShort(us.date, lang)}`, formatHktDateShort(us.date, lang));
}

function flagList(us: UpcomingSailing, lang: Lang): string[] {
  return (us.s.fl ?? [])
    .filter((f) => VISIBLE_FLAGS.has(f) && f !== "db-north" && f !== "via-kwuntong")
    .map((f) => flagLabel(f, lang))
    .filter((x): x is string => Boolean(x));
}

function ShipIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M3 15.5c1.8.9 3.5.9 5.3 0 1.8-.9 3.5-.9 5.3 0 1.8.9 3.5.9 5.3 0" strokeLinecap="round" />
      <path d="M5 13l1.6-3.4h10.8L19 13l-1.4 3.2H6.4L5 13z" strokeLinejoin="round" />
      <path d="M9 9.6V7.2h6v2.4" strokeLinejoin="round" />
      <path d="M12 4.2v1.6" strokeLinecap="round" />
    </svg>
  );
}

function SwapIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
      <path d="M7 7h11l-3-3M17 17H6l3 3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" className="h-4 w-4" aria-hidden="true">
      <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.1 6.6 20l1.1-6.1L3.2 9.6l6.1-.8L12 3.2z" strokeLinejoin="round" />
    </svg>
  );
}

function WarningIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
      <path d="M12 4.5l8.4 14.6H3.6L12 4.5z" strokeLinejoin="round" />
      <path d="M12 10v4.2M12 16.9v.2" strokeLinecap="round" />
    </svg>
  );
}

interface NextPanelProps {
  kind: "fast" | "ordinary";
  next: UpcomingSailing | null;
  following: UpcomingSailing[];
  lastOfKindGone: boolean;
  lastOfKindTime: string | null;
  today: string;
  nowMs: number;
  lang: Lang;
  pier: string;
}

function FlapPanel({
  kind,
  next,
  following,
  lastOfKindGone,
  lastOfKindTime,
  today,
  nowMs,
  lang,
  pier,
}: NextPanelProps) {
  const isFast = kind === "fast";
  const accent = isFast ? "gold" : "cream";
  const label = KIND_LABEL[kind];
  return (
    <div
      className={`relative flex flex-col gap-3 rounded-2xl border p-4 sm:p-5 ${
        isFast
          ? "border-brass-500/40 bg-[#0a1830]/80"
          : "border-slate-300/15 bg-[#081426]/80"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide ${
              isFast ? "bg-brass-500 text-navy-950" : "bg-cream/90 text-navy-900"
            }`}
          >
            <ShipIcon className="h-3.5 w-3.5" />
            {pick(lang, label.zh, label.en)}
          </span>
          <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
            {pick(lang, isFast ? "Fast Ferry" : "Ordinary Ferry", isFast ? "快船" : "普通渡輪")}
          </span>
        </div>
        <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-slate-300">
          {pier}
        </span>
      </div>

      {next ? (
        <>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                {pick(lang, "倒數 Countdown", "倒數 Countdown")}
              </span>
              <SplitFlap
                value={countdownString(next.epoch, nowMs)}
                size="lg"
                accent={accent}
                ariaLabel={`${pick(lang, "倒數", "Countdown")} ${countdownString(next.epoch, nowMs)}`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                {pick(lang, "開出時間", "Departs")}
              </span>
              <div className="flex items-baseline gap-2">
                <span className="tabular font-mono text-2xl font-bold text-cream sm:text-3xl">{timeOf(next.s)}</span>
                {next.nextDay && (
                  <span className="rounded bg-brass-500/20 px-1.5 py-0.5 text-[10px] font-bold text-brass-300">+1</span>
                )}
                {dayTag(next, today, lang) && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
                    {dayTag(next, today, lang)}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-400">
                {pick(lang, `約 ${Math.max(1, next.minsUntil)} 分鐘後開出`, `in about ${Math.max(1, next.minsUntil)} min`)}
                {next.minsUntil >= 60 ? ` · ${Math.floor(next.minsUntil / 60)}h ${next.minsUntil % 60}m` : ""}
              </span>
            </div>
          </div>

          {following.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                {pick(lang, "再下班", "Then")}
              </span>
              {following.slice(0, 4).map((u) => (
                <span
                  key={u.epoch}
                  className="tabular inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[12px] text-slate-200"
                >
                  {timeOf(u.s)}
                  {u.nextDay && <sup className="text-[8px] text-brass-300">+1</sup>}
                  {dayTag(u, today, lang) && <span className="text-[9px] text-slate-400">{dayTag(u, today, lang)}</span>}
                </span>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="flex min-h-[104px] items-center rounded-xl border border-dashed border-white/15 px-4 py-5 text-sm text-slate-300">
          {pick(lang, "此時段沒有此類船班次。", "No sailings of this vessel type in the timetable.")}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2 text-[11px]">
        {lastOfKindTime ? (
          lastOfKindGone ? (
            <span className="font-semibold text-amber-300/90">
              {pick(lang, `今日${label.zh}尾班 ${lastOfKindTime} 已開出`, `Today's last ${label.en.toLowerCase()} (${lastOfKindTime}) has departed`)}
            </span>
          ) : (
            <span className="text-slate-400">
              {pick(lang, `今日${label.zh}尾班船 ${lastOfKindTime}`, `Last ${label.en.toLowerCase()} today: ${lastOfKindTime}`)}
            </span>
          )
        ) : (
          <span className="text-slate-500">{pick(lang, "此班次表不設此船種", "Not in this timetable")}</span>
        )}
      </div>
    </div>
  );
}

export default function DepartureBoard({
  route,
  dirIndex,
  nowMs,
  holidayDates,
  holidays,
  dayMode,
  lang,
  isFavorite,
  onToggleFavorite,
  onSwapDir,
}: DepartureBoardProps) {
  const parts = hktParts(nowMs);
  const today = parts.date;
  const actualClass: DayClass = dayClassForDate(today, holidayDates);
  const selectedClass: DayClass = resolveDayClass(actualClass, dayMode);
  const todayHoliday = holidays.find((h) => h.date === today);
  const origin = dirIndex === 0 ? route.from : route.to;
  const dest = dirIndex === 0 ? route.to : route.from;

  const upcoming = upcomingSailings(route, dirIndex, nowMs, holidayDates, dayMode, 24);
  const todayInfo = todaySchedule(route, dirIndex, nowMs, holidayDates, dayMode);

  // Last sailing of the selected class (whole day, not just remaining)
  const list = route.t[selectedClass]?.[dirIndex] ?? [];
  const lastToday = todayInfo.last;
  const lastTodayTime = lastToday ? timeOf(lastToday) + (lastToday.nd ? " +1" : "") : null;
  const lastOfKind = (k: "fast" | "ordinary") => {
    const arr = list.filter((s) => s.k === k);
    if (arr.length === 0) return null;
    const s = arr[arr.length - 1];
    return { time: timeOf(s) + (s.nd ? " +1" : ""), m: s.m + (s.nd ? 1440 : 0) };
  };
  const nowMin = parts.minutesOfDay;
  const remainingToday = todayInfo.remainingEpoch.length;
  const nextOverall = upcoming[0] ?? null;
  const isLastToday = nextOverall && nextOverall.today && remainingToday === 1;
  const selectedLabel = pick(lang, DAY_LABEL[selectedClass].zh, DAY_LABEL[selectedClass].en);
  const actualLabel = pick(lang, DAY_LABEL[actualClass].zh, DAY_LABEL[actualClass].en);

  const fast = nextOfKind(upcoming, "fast");
  const ordinary = nextOfKind(upcoming, "ordinary");
  const followFast = upcoming.filter((u) => u.s.k === "fast" && u.epoch !== fast?.epoch);
  const followOrdinary = upcoming.filter((u) => u.s.k === "ordinary" && u.epoch !== ordinary?.epoch);
  const followSingle = upcoming.slice(1);
  const fastLast = lastOfKind("fast");
  const ordinaryLast = lastOfKind("ordinary");

  return (
    <section className="surface-card-dark relative overflow-hidden rounded-3xl p-4 sm:p-6 lg:p-7" data-testid="departure-board">
      {/* soft brass glow in the corner */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brass-500/15 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-20 bottom-0 h-48 w-48 rounded-full bg-sea-500/15 blur-3xl" aria-hidden="true" />

      {/* ------------------------------------------------------------- */}
      {/* Header row                                                    */}
      {/* ------------------------------------------------------------- */}
      <div className="relative flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-brass-400">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-pulseDot rounded-full bg-brass-400" />
              </span>
              {pick(lang, "實時登船板 · LIVE DEPARTURES", "LIVE DEPARTURE BOARD · 實時登船板")}
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-cream sm:text-3xl lg:text-4xl">
              {pick(lang, route.zh, route.en)}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[12px] font-semibold text-cream">
                {pick(lang, origin.zh, origin.en)}
              </span>
              <span className="text-brass-400" aria-hidden="true">→</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[12px] font-semibold text-cream">
                {pick(lang, dest.zh, dest.en)}
              </span>
              {route.viaZh && (
                <span className="text-[12px] text-slate-400">{pick(lang, route.viaZh, route.viaEn ?? "")}</span>
              )}
              <span className="text-slate-500">·</span>
              <span className="text-[12px] text-slate-300">{pick(lang, route.opZh, route.opEn)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSwapDir}
              data-testid="swap-direction"
              className="inline-flex items-center gap-1.5 rounded-full border border-brass-500/45 bg-brass-500/10 px-3.5 py-2 text-[12px] font-bold text-brass-200 transition hover:bg-brass-500/20 active:scale-95"
            >
              <SwapIcon />
              {pick(lang, "反方向", "Reverse")}
            </button>
            <button
              type="button"
              onClick={onToggleFavorite}
              data-testid="favorite-toggle"
              aria-pressed={isFavorite}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12px] font-bold transition active:scale-95 ${
                isFavorite
                  ? "border-brass-400 bg-brass-500 text-navy-950"
                  : "border-white/15 bg-white/[0.04] text-slate-200 hover:border-brass-500/50"
              }`}
            >
              <StarIcon filled={isFavorite} />
              {isFavorite ? pick(lang, "已收藏", "Saved") : pick(lang, "收藏", "Save")}
            </button>
          </div>
        </div>

        {/* Day-class badge */}
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span
            data-testid="active-day-class"
            className="inline-flex items-center gap-1.5 rounded-full border border-brass-500/35 bg-brass-500/10 px-3 py-1 font-semibold text-brass-200"
          >
            <span className="tabular">
              {todayHoliday
                ? pick(lang, `今日公眾假期：${todayHoliday.name}`, `Public holiday today: ${todayHoliday.name}`)
                : pick(lang, `${formatHktDateShort(today, lang)} · ${actualLabel}`, `${formatHktDateShort(today, lang)} · ${actualLabel}`)}
            </span>
          </span>
          {dayMode !== "auto" && (
            <span
              data-testid="day-mode-manual"
              className="rounded-full border border-sky-300/30 bg-sky-300/10 px-3 py-1 text-sky-200"
            >
              {pick(lang, `檢視中：${selectedLabel}班次（手動）`, `Viewing: ${selectedLabel} timetable (manual)`)}
            </span>
          )}
          {dayMode === "auto" && selectedClass === "sat" && (
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-slate-300">
              {pick(lang, "星期六班次", "Saturday timetable")}
            </span>
          )}
        </div>

        <div className="brass-rule" />

        {/* ----------------------------------------------------------- */}
        {/* Main flap panels                                            */}
        {/* ----------------------------------------------------------- */}
        {route.board === "dual" ? (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4" data-testid="dual-board">
            <FlapPanel
              kind="fast"
              next={fast}
              following={followFast}
              lastOfKindGone={fastLast ? fastLast.m <= nowMin : false}
              lastOfKindTime={fastLast?.time ?? null}
              today={today}
              nowMs={nowMs}
              lang={lang}
              pier={pierBadge(origin, lang)}
            />
            <FlapPanel
              kind="ordinary"
              next={ordinary}
              following={followOrdinary}
              lastOfKindGone={ordinaryLast ? ordinaryLast.m <= nowMin : false}
              lastOfKindTime={ordinaryLast?.time ?? null}
              today={today}
              nowMs={nowMs}
              lang={lang}
              pier={pierBadge(origin, lang)}
            />
          </div>
        ) : (
          <div
            className="relative flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0a1830]/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            data-testid="single-board"
          >
            {nextOverall ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-brass-400">
                    {pick(lang, "下一班 · NEXT SAILING", "NEXT SAILING · 下一班")}
                  </span>
                  <SplitFlap
                    value={countdownString(nextOverall.epoch, nowMs)}
                    size="xl"
                    accent="gold"
                    ariaLabel={`${pick(lang, "下一班倒數", "Next sailing countdown")} ${countdownString(nextOverall.epoch, nowMs)}`}
                  />
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <div className="flex items-center gap-2">
                    <span className="tabular font-mono text-3xl font-bold text-cream sm:text-4xl">{timeOf(nextOverall.s)}</span>
                    {nextOverall.nextDay && (
                      <span className="rounded bg-brass-500/20 px-1.5 py-0.5 text-[10px] font-bold text-brass-300">+1</span>
                    )}
                    {dayTag(nextOverall, today, lang) && (
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-slate-100">
                        {dayTag(nextOverall, today, lang)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-300 sm:justify-end">
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-semibold text-cream">
                      {pierBadge(origin, lang)}
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1">
                      {pick(lang, route.vesselZh ?? "渡輪", route.vesselEn ?? "Ferry")}
                    </span>
                    {nextOverall.s.k !== "unknown" && (
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1">
                        {pick(lang, KIND_LABEL[nextOverall.s.k].zh, KIND_LABEL[nextOverall.s.k].en)}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {pick(lang, `約 ${Math.max(1, nextOverall.minsUntil)} 分鐘後開出`, `in about ${Math.max(1, nextOverall.minsUntil)} min`)}
                  </span>
                </div>
              </>
            ) : (
              <div className="py-6 text-sm text-slate-300">
                {pick(
                  lang,
                  "此方向在所選班次表沒有航班（例如星期一至五不設啟德開出班次）。試試切換「星期日及公眾假期」或反方向。",
                  "No sailings in this direction for the selected timetable (e.g. no Kai Tak departures on Mon–Fri). Try the Sunday & PH timetable or the reverse direction.",
                )}
              </div>
            )}
          </div>
        )}

        {/* Following sailings for single-board routes */}
        {route.board === "single" && followSingle.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              {pick(lang, "其後班次", "Then")}
            </span>
            {followSingle.slice(0, 6).map((u) => (
              <span
                key={u.epoch}
                className="tabular inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[12px] text-slate-200"
              >
                {timeOf(u.s)}
                {u.nextDay && <sup className="text-[8px] text-brass-300">+1</sup>}
                {dayTag(u, today, lang) && <span className="text-[9px] text-slate-400">{dayTag(u, today, lang)}</span>}
                {u.s.k !== "unknown" && (
                  <span className="rounded bg-white/10 px-1 text-[9px] font-sans font-semibold text-slate-300">
                    {pick(lang, KIND_LABEL[u.s.k].shortZh, KIND_LABEL[u.s.k].shortEn)}
                  </span>
                )}
              </span>
            ))}
          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* Last-sailing warning strip                                  */}
        {/* ----------------------------------------------------------- */}
        <div
          data-testid="last-sailing-strip"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-[12px] ${
            todayInfo.lastGone
              ? "border-amber-400/40 bg-amber-400/10 text-amber-100"
              : isLastToday
                ? "border-rose-400/50 bg-rose-500/15 text-rose-100"
                : "border-white/10 bg-white/[0.03] text-slate-300"
          }`}
        >
          <span className="inline-flex items-center gap-2 font-semibold">
            <WarningIcon className="h-4 w-4 shrink-0" />
            {todayInfo.lastGone && lastTodayTime ? (
              pick(
                lang,
                `今日（${selectedLabel}）尾班船 ${lastTodayTime} 已開出 — 下一班為${nextOverall ? ` ${formatHktDateShort(nextOverall.date, lang)} ${timeOf(nextOverall.s)}` : "明日"}`,
                `Today's last sailing (${selectedLabel}) at ${lastTodayTime} has departed — next is ${nextOverall ? `${formatHktDateShort(nextOverall.date, lang)} ${timeOf(nextOverall.s)}` : "tomorrow"}`,
              )
            ) : isLastToday && lastTodayTime ? (
              pick(lang, `尾班船警告：今日最後一班係 ${lastTodayTime}，要搭就快啲！`, `Last-sailing warning: today's final sailing is ${lastTodayTime}.`)
            ) : lastTodayTime ? (
              pick(
                lang,
                `今日（${selectedLabel}）尾班船 ${lastTodayTime} · 今日仲有 ${remainingToday} 班`,
                `Today's last sailing (${selectedLabel}): ${lastTodayTime} · ${remainingToday} sailings left today`,
              )
            ) : (
              pick(lang, "所選班次表今日沒有航班", "No sailings today in the selected timetable")
            )}
          </span>
          <span className="text-[11px] opacity-80">
            {pick(lang, `原定航程：${route.journeyZh}`, `Scheduled journey: ${route.journeyEn}`)}
          </span>
        </div>

        {/* visible flag hints for the next sailing (e.g. limited to certain days) */}
        {nextOverall && flagList(nextOverall, lang).length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
            <span>{pick(lang, "下一班備註：", "Next sailing note: ")}</span>
            {flagList(nextOverall, lang).map((t) => (
              <span key={t} className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-200">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
