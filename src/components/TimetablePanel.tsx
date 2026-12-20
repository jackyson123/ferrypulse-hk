"use client";

import type { ClientRoute, Sailing } from "@/lib/ferry/types";
import type { DayMode } from "@/lib/ferry/schedule";
import { hktMidnightMs, todaySchedule } from "@/lib/ferry/schedule";
import {
  DAY_LABEL,
  KIND_LABEL,
  flagLabel,
  formatHktDate,
  pick,
  VISIBLE_FLAGS,
  type Lang,
} from "@/lib/ferry/i18n";

interface TimetablePanelProps {
  route: ClientRoute;
  dirIndex: 0 | 1;
  nowMs: number;
  holidayDates: Set<string>;
  dayMode: DayMode;
  lang: Lang;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function timeOf(s: Sailing): string {
  return `${pad2(Math.floor((s.m % 1440) / 60))}:${pad2(s.m % 60)}`;
}

export default function TimetablePanel({
  route,
  dirIndex,
  nowMs,
  holidayDates,
  dayMode,
  lang,
}: TimetablePanelProps) {
  const tt = todaySchedule(route, dirIndex, nowMs, holidayDates, dayMode);
  const origin = dirIndex === 0 ? route.from : route.to;
  const dest = dirIndex === 0 ? route.to : route.from;
  const midnight = hktMidnightMs(tt.date);
  const clsLabel = pick(lang, DAY_LABEL[tt.cls].zh, DAY_LABEL[tt.cls].en);
  const dual = route.board === "dual";
  const isRedundantFlag = (f: string) =>
    (f === "mon-fri-only" && tt.cls === "mon-fri") ||
    (f === "sat-only" && tt.cls === "sat") ||
    (f === "sun-ph-only" && tt.cls === "sun-ph") ||
    f === "ordinary-freight" ||
    f === "fast-400";
  const nextEpoch = tt.remainingEpoch.length > 0 ? tt.remainingEpoch[0] : null;

  return (
    <div className="mt-4" data-testid="timetable-panel">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-extrabold text-navy-900">
            {pick(lang, "今日班次表", "Today's timetable")}
            <span className="ml-2 text-[12px] font-semibold text-slate-500">
              {formatHktDate(tt.date, lang)} · {clsLabel}
            </span>
          </h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            {pick(lang, origin.zh, origin.en)} → {pick(lang, dest.zh, dest.en)}
            {route.viaZh ? `（${pick(lang, route.viaZh, route.viaEn ?? "")}）` : ""}
            {" · "}
            {pick(lang, `共 ${tt.sailings.length} 班`, `${tt.sailings.length} sailings`)}
            {tt.cls === "sat" && (
              <span className="ml-1 rounded bg-navy-900/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-navy-800">
                {pick(lang, "星期六班次", "Saturday schedule")}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
          {dual && (
            <>
              <span className="inline-flex items-center gap-1 rounded-md border border-brass-500/50 bg-brass-200/50 px-1.5 py-0.5 font-semibold text-navy-900">
                {pick(lang, "快", "F")}
              </span>
              <span>{pick(lang, "快船", "Fast")}</span>
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-semibold text-navy-900">
                {pick(lang, "普", "O")}
              </span>
              <span>{pick(lang, "普通渡輪", "Ordinary")}</span>
            </>
          )}
          <span className="ml-1 rounded-md border border-brass-500/60 bg-brass-200/50 px-1.5 py-0.5 font-semibold text-navy-900">
            ●
          </span>
          <span>{pick(lang, "下一班", "Next")}</span>
          <span className="rounded bg-navy-900/[0.06] px-1.5 py-0.5 font-semibold text-navy-800">+1</span>
          <span>{pick(lang, "翌日", "next day")}</span>
        </div>
      </div>

      {tt.sailings.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-[13px] leading-relaxed text-slate-600">
          {tt.cls === "mon-fri" && route.id === "northpoint-kwuntong-kaitak" && dirIndex === 1 ? (
            pick(
              lang,
              "官方時間表：星期一至五不設「啟德 → 北角」班次（平日只設北角 ↔ 觀塘）。請切換至「星期日及公眾假期」或按「反方向」睇北角開出。",
              "Official timetable: there are no Kai Tak → North Point sailings on Mondays–Fridays (weekdays run North Point ↔ Kwun Tong only). Switch to the Sunday & PH timetable or reverse the direction.",
            )
          ) : (
            pick(lang, "所選班次表今日沒有此方向的航班。", "No sailings in this direction for the selected timetable.")
          )}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
          {tt.sailings.map((s, i) => {
            const epoch = midnight + s.m * 60000 + (s.nd ? 86400000 : 0);
            const departed = epoch < nowMs;
            const isNext = nextEpoch !== null && epoch === nextEpoch;
            const isLast = i === tt.sailings.length - 1;
            const flags = (s.fl ?? [])
              .filter((f) => VISIBLE_FLAGS.has(f) && !isRedundantFlag(f))
              .map((f) => flagLabel(f, lang))
              .filter((x): x is string => Boolean(x));
            return (
              <div
                key={`${s.m}-${s.nd ? 1 : 0}-${i}`}
                data-testid={`sailing-${timeOf(s)}${s.nd ? "-next" : ""}`}
                className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 transition ${
                  isNext
                    ? "border-brass-600 bg-brass-200/70 shadow-[0_0_0_2px_rgba(212,168,83,0.35)]"
                    : departed
                      ? "border-slate-200 bg-slate-50/70 opacity-50"
                      : "border-slate-200 bg-white"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-1">
                    <span className="tabular font-mono text-[15px] font-bold leading-none text-navy-900">
                      {timeOf(s)}
                    </span>
                    {s.nd && <sup className="text-[9px] font-bold text-brass-700">+1</sup>}
                    {isNext && (
                      <span className="ml-1 rounded bg-navy-900 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-brass-300">
                        {pick(lang, "下一班", "NEXT")}
                      </span>
                    )}
                    {isLast && !isNext && (
                      <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[8px] font-bold text-amber-900">
                        {pick(lang, "尾班", "LAST")}
                      </span>
                    )}
                    {isLast && isNext && (
                      <span className="ml-1 rounded bg-rose-600 px-1 py-0.5 text-[8px] font-bold text-white">
                        {pick(lang, "尾班", "LAST")}
                      </span>
                    )}
                  </div>
                  {flags.length > 0 && (
                    <div className="mt-0.5 truncate text-[10px] leading-tight text-slate-500">
                      {flags.join(" · ")}
                    </div>
                  )}
                </div>
                {dual && (
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      s.k === "fast"
                        ? "bg-brass-500 text-navy-950"
                        : s.k === "ordinary"
                          ? "bg-slate-200 text-navy-900"
                          : "bg-slate-100 text-slate-500"
                    }`}
                    title={pick(lang, KIND_LABEL[s.k].zh, KIND_LABEL[s.k].en)}
                  >
                    {pick(lang, KIND_LABEL[s.k].shortZh, KIND_LABEL[s.k].shortEn)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {route.notesZh && (
        <p className="mt-3 rounded-lg bg-navy-900/[0.04] px-3 py-2 text-[11.5px] leading-relaxed text-slate-600">
          <span className="font-semibold text-navy-900">{pick(lang, "備註：", "Note: ")}</span>
          {pick(lang, route.notesZh, route.notesEn ?? "")}
        </p>
      )}
    </div>
  );
}
