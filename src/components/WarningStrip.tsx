"use client";

import type { HkoWarning } from "@/lib/ferry/types";
import { pick, warningAdvice, type Lang } from "@/lib/ferry/i18n";

interface WarningStripProps {
  warnings: HkoWarning[];
  warningSource: "live" | "snapshot";
  lang: Lang;
}

const LEVEL_STYLE: Record<string, string> = {
  typhoon: "border-rose-400/60 bg-rose-500/15 text-rose-100",
  monsoon: "border-amber-400/60 bg-amber-400/15 text-amber-100",
  thunderstorm: "border-amber-300/50 bg-amber-300/10 text-amber-100",
  rainstorm: "border-amber-300/50 bg-amber-300/10 text-amber-100",
  cold: "border-sky-300/40 bg-sky-300/10 text-sky-100",
  hot: "border-orange-300/40 bg-orange-300/10 text-orange-100",
  fire: "border-orange-300/30 bg-orange-300/[0.07] text-orange-100/90",
  other: "border-white/15 bg-white/[0.05] text-slate-200",
};

function formatIssue(time: string | undefined, lang: Lang): string | null {
  if (!time) return null;
  const m = time.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  return pick(lang, `${Number(m[2])}月${Number(m[3])}日 ${m[4]}:${m[5]}`, `${m[3]}/${m[2]} ${m[4]}:${m[5]}`);
}

export default function WarningStrip({ warnings, warningSource, lang }: WarningStripProps) {
  if (warnings.length === 0) {
    return (
      <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-300/20 bg-emerald-400/[0.06] px-4 py-2.5 text-[12px] text-emerald-100/90">
        <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
        {pick(lang, "天文台現時沒有生效警告 — 渡輪服務天氣風險低。", "No active HKO warnings right now — low weather risk for ferry services.")}
      </div>
    );
  }

  const ferryRelevant = warnings.filter((w) => ["typhoon", "monsoon", "thunderstorm", "rainstorm"].includes(w.level ?? "other"));
  const advice = ferryRelevant.length > 0 ? warningAdvice(ferryRelevant[0].level, lang) : null;

  return (
    <section
      className="mb-4 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-400/[0.12] via-navy-900/60 to-navy-900/40 p-3 sm:p-3.5"
      data-testid="hko-warning-strip"
      aria-label={pick(lang, "天文台警告", "HKO warnings")}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-200">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4" aria-hidden="true">
            <path d="M12 4.5l8.4 14.6H3.6L12 4.5z" strokeLinejoin="round" />
            <path d="M12 10v4.2M12 16.9v.2" strokeLinecap="round" />
          </svg>
          {pick(lang, "天文台警告生效中", "HKO warnings in force")}
        </span>
        {warnings.map((w) => (
          <span
            key={w.code}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold ${
              LEVEL_STYLE[w.level ?? "other"] ?? LEVEL_STYLE.other
            }`}
          >
            {pick(lang, w.name, w.en ?? w.name)}
            {formatIssue(w.issueTime, lang) && (
              <span className="text-[10px] font-normal opacity-75">{formatIssue(w.issueTime, lang)}</span>
            )}
          </span>
        ))}
        <span className="ml-auto text-[10px] text-slate-400">
          {warningSource === "live"
            ? pick(lang, "香港天文台 · 即時", "HKO · live")
            : pick(lang, "香港天文台 · 快照", "HKO · snapshot")}
        </span>
      </div>
      {advice && <p className="mt-2 text-[12px] leading-relaxed text-amber-50/90">{advice}</p>}
    </section>
  );
}
