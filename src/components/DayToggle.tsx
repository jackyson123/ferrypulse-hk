"use client";

import type { DayClass } from "@/lib/ferry/types";
import type { DayMode } from "@/lib/ferry/schedule";
import { DAY_LABEL, formatHktDateShort, pick, type Lang } from "@/lib/ferry/i18n";

interface DayToggleProps {
  dayMode: DayMode;
  onDayModeChange: (mode: DayMode) => void;
  actualClass: DayClass;
  selectedClass: DayClass;
  todayDate: string;
  holidayName: string | null;
  lang: Lang;
}

const WEEKDAY_CLASSES: DayClass[] = ["mon-fri", "sat"];
void WEEKDAY_CLASSES;

export default function DayToggle({
  dayMode,
  onDayModeChange,
  actualClass,
  selectedClass,
  todayDate,
  holidayName,
  lang,
}: DayToggleProps) {
  const isWeekdayView = selectedClass !== "sun-ph";
  const isHolidayView = selectedClass === "sun-ph";

  const pillBase =
    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-bold transition active:scale-[0.97] border";

  return (
    <div className="flex flex-col gap-2" data-testid="day-toggle">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[13px] font-extrabold uppercase tracking-[0.14em] text-navy-900">
          {pick(lang, "班次日子", "Service day")}
          <span className="ml-2 font-medium normal-case tracking-normal text-slate-500">
            {pick(lang, "平日／星期六 vs 星期日及公眾假期", "Weekday/Sat vs Sunday & Public Holidays")}
          </span>
        </h2>
        <button
          type="button"
          onClick={() => onDayModeChange("auto")}
          aria-pressed={dayMode === "auto"}
          data-testid="day-auto"
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
            dayMode === "auto"
              ? "border-navy-900 bg-navy-900 text-cream"
              : "border-slate-300 bg-white text-slate-600 hover:border-navy-700"
          }`}
        >
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${dayMode === "auto" ? "bg-brass-400" : "bg-slate-400"}`} />
          {pick(lang, "自動（跟今日）", "Auto (today)")}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="day-weekday"
          aria-pressed={isWeekdayView && dayMode !== "auto" ? true : dayMode === "auto" && isWeekdayView}
          onClick={() => onDayModeChange("weekday")}
          className={`${pillBase} ${
            isWeekdayView
              ? dayMode === "auto"
                ? "border-navy-900/20 bg-navy-900/[0.06] text-navy-900"
                : "border-navy-900 bg-navy-900 text-cream shadow-card"
              : "border-slate-300 bg-white text-slate-600 hover:border-navy-700 hover:text-navy-900"
          }`}
        >
          {pick(lang, "星期一至六", "Mon–Sat")}
          {isWeekdayView && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                dayMode === "auto" ? "bg-navy-900 text-cream" : "bg-brass-400 text-navy-950"
              }`}
            >
              {pick(lang, DAY_LABEL[selectedClass].shortZh, DAY_LABEL[selectedClass].shortEn)}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="day-holiday"
          aria-pressed={isHolidayView}
          onClick={() => onDayModeChange("holiday")}
          className={`${pillBase} ${
            isHolidayView
              ? dayMode === "auto"
                ? "border-brass-600/50 bg-brass-200/60 text-navy-900"
                : "border-brass-600 bg-brass-500 text-navy-950 shadow-card"
              : "border-slate-300 bg-white text-slate-600 hover:border-brass-600 hover:text-navy-900"
          }`}
        >
          {pick(lang, "星期日及公眾假期", "Sundays & Public Holidays")}
          {isHolidayView && dayMode === "auto" && (
            <span className="rounded-full bg-brass-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {pick(lang, "今日", "today")}
            </span>
          )}
        </button>
      </div>

      <p className="text-[11.5px] leading-relaxed text-slate-600">
        {dayMode === "auto" ? (
          todayDate ? (
            holidayName ? (
              <>
                {pick(lang, "1823 公眾假期表顯示 ", "The 1823 holiday list shows ")}
                <strong className="font-semibold text-navy-900">
                  {formatHktDateShort(todayDate, lang)} {pick(lang, "係公眾假期：", "is a public holiday: ")}
                  {holidayName}
                </strong>
                {pick(lang, "，已自動套用「星期日及公眾假期」班次同票價。", " — the Sunday & Public Holiday timetable and fares are applied automatically.")}
              </>
            ) : (
              <>
                {pick(lang, "自動偵測：", "Auto-detected: ")}
                <strong className="font-semibold text-navy-900">
                  {formatHktDateShort(todayDate, lang)}
                </strong>
                {pick(lang, " 屬 ", " falls on ")}
                <strong className="font-semibold text-navy-900">
                  {pick(lang, DAY_LABEL[actualClass].zh, DAY_LABEL[actualClass].en)}
                </strong>
                {pick(lang, "，已套用對應班次表同票價（公眾假期資料來自 1823）。", " — the matching timetable and fares are applied (holiday list from 1823).")}
              </>
            )
          ) : null
        ) : (
          <>
            {pick(
              lang,
              `手動檢視「${DAY_LABEL[selectedClass].zh}」班次表（今日實際為「${DAY_LABEL[actualClass].zh}」）。`,
              `Viewing the “${DAY_LABEL[selectedClass].en}” timetable manually (today is actually “${DAY_LABEL[actualClass].en}”).`,
            )}
          </>
        )}
      </p>
    </div>
  );
}
