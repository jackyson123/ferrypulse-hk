"use client";

import type { DataSourceStatus, DayClass } from "@/lib/ferry/types";
import { DAY_LABEL, formatHktDate, pick, weekdayLabel, type Lang } from "@/lib/ferry/i18n";
import { hktParts } from "@/lib/ferry/schedule";

interface HeaderProps {
  nowMs: number;
  actualClass: DayClass;
  holidayName: string | null;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  sources: DataSourceStatus[];
  tdCapturedAt: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export default function Header({
  nowMs,
  actualClass,
  holidayName,
  lang,
  onLangChange,
  sources,
  tdCapturedAt,
}: HeaderProps) {
  const p = hktParts(nowMs);
  const clock = `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
  const dateText = formatHktDate(p.date, lang);
  const classText = pick(lang, DAY_LABEL[actualClass].zh, DAY_LABEL[actualClass].en);

  const liveCount = sources.filter((s) => s.ok && (s.source === "live" || s.source === "mixed")).length;
  const fresh = liveCount >= 2;
  const capturedText = (() => {
    // explicit UTC+8 formatting of the snapshot capture time (no locale APIs)
    const ms = Date.parse(tdCapturedAt);
    if (!Number.isFinite(ms)) return "";
    const t = hktParts(ms);
    return `${t.year}-${pad2(t.month)}-${pad2(t.day)} ${pad2(t.hour)}:${pad2(t.minute)} HKT`;
  })();

  return (
    <header className="sticky top-0 z-[1100] border-b border-white/10 bg-navy-950/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1360px] items-center justify-between gap-3 px-3 py-2.5 sm:px-5 lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-brass-500/50 bg-navy-900 shadow-brass">
            <svg viewBox="0 0 64 64" className="h-7 w-7" aria-hidden="true">
              <path d="M8 42c6 2.4 11 2.4 16 0s10-2.4 16 0 11 2.4 16 0" fill="none" stroke="#2C7DA0" strokeWidth="4" strokeLinecap="round" />
              <path d="M14 34l9-2 4-11h10l4 11 9 2-3 7H17z" fill="#F6ECD6" />
              <rect x="26" y="13" width="12" height="8" rx="2" fill="#D4A853" />
              <rect x="28.5" y="15.5" width="7" height="3" rx="1" fill="#102B4E" />
              <path d="M14 34h36" stroke="#D4A853" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </span>
          <div className="leading-tight">
            <div className="text-[15px] font-extrabold tracking-tight text-cream sm:text-lg">
              FerryPulse <span className="text-brass-400">HK</span>
            </div>
            <div className="text-[10px] font-medium tracking-wide text-slate-400 sm:text-[11px]">
              {pick(lang, "香港離島・渡輪實況通", "Hong Kong Ferry Live Board")}
            </div>
          </div>
        </div>

        {/* HKT clock & service-day badge */}
        <div className="hidden items-center gap-3 md:flex">
          <div className="flex items-baseline gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5">
            <span className="tabular font-mono text-lg font-bold tracking-wider text-cream" data-testid="hkt-clock">
              {clock}
            </span>
            <span className="text-[11px] font-semibold text-brass-300">HKT</span>
          </div>
          <div className="leading-tight">
            <div className="text-[12px] font-semibold text-slate-200">{dateText}</div>
            <div className="text-[11px] text-brass-300/90">
              {holidayName
                ? pick(lang, `公眾假期：${holidayName}`, `Public holiday: ${holidayName}`)
                : `${weekdayLabel(p.dow, lang)} · ${classText}${pick(lang, "班次", " timetable")}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="tabular rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[12px] font-bold text-cream md:hidden"
            data-testid="hkt-clock-mobile"
            aria-label="Hong Kong time"
          >
            {pad2(p.hour)}:{pad2(p.minute)}
          </span>
          <div
            className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-slate-300 sm:flex"
            title={`${pick(lang, "官方數據快照：", "Official snapshot: ")}${capturedText}`}
          >
            <span className={`inline-block h-2 w-2 rounded-full ${fresh ? "bg-emerald-400" : "bg-amber-400"} animate-pulseDot`} />
            <span>
              {fresh
                ? pick(lang, "官方數據・即時", "Official data · live")
                : pick(lang, "官方快照", "Official snapshot")}
            </span>
          </div>

          <div className="inline-flex rounded-full border border-white/15 bg-white/[0.04] p-0.5" role="group" aria-label={pick(lang, "語言", "Language")}>
            <button
              type="button"
              onClick={() => onLangChange("zh")}
              aria-pressed={lang === "zh"}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                lang === "zh" ? "bg-brass-500 text-navy-950" : "text-slate-300 hover:text-cream"
              }`}
            >
              繁
            </button>
            <button
              type="button"
              onClick={() => onLangChange("en")}
              aria-pressed={lang === "en"}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                lang === "en" ? "bg-brass-500 text-navy-950" : "text-slate-300 hover:text-cream"
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
