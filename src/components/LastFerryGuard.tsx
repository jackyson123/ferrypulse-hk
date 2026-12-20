"use client";

import { useEffect, useMemo, useState } from "react";

import type { ClientRoute } from "@/lib/ferry/types";
import { countdownParts, hktParts } from "@/lib/ferry/schedule";
import {
  buildLastFerryIcs,
  lastFerryGuard,
  lastFerryIcsFilename,
  lastFerryShareText,
  sailingTime,
  type GuardLevel,
} from "@/lib/ferry/last-ferry";
import { DAY_LABEL, KIND_LABEL, formatHktDateShort, pick, type Lang } from "@/lib/ferry/i18n";

interface LastFerryGuardProps {
  /** All routes, for the guard's own route picker. */
  routes: ClientRoute[];
  /** Route/direction currently on the departure board — the guard defaults
   *  to the return leg (same route, opposite direction) and re-syncs when
   *  the board selection changes, unless the user picks inside the guard. */
  boardRoute: ClientRoute;
  boardDirIndex: 0 | 1;
  nowMs: number;
  holidayDates: Set<string>;
  lang: Lang;
}

const REMINDER_CHOICES = [30, 60, 90, 120] as const;

const LEVEL_STYLE: Record<GuardLevel, string> = {
  ok: "border-emerald-400/35 bg-emerald-400/10 text-emerald-100",
  soon: "border-brass-400/45 bg-brass-500/10 text-brass-100",
  urgent: "border-amber-400/50 bg-amber-400/10 text-amber-100",
  critical: "border-rose-400/60 bg-rose-500/15 text-rose-100",
  gone: "border-amber-400/40 bg-amber-400/10 text-amber-100",
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export default function LastFerryGuard({
  routes,
  boardRoute,
  boardDirIndex,
  nowMs,
  holidayDates,
  lang,
}: LastFerryGuardProps) {
  const returnDir = (boardDirIndex === 0 ? 1 : 0) as 0 | 1;
  const [routeId, setRouteId] = useState(boardRoute.id);
  const [dirIndex, setDirIndex] = useState<0 | 1>(returnDir);
  const [reminderMinutes, setReminderMinutes] = useState<number>(60);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Follow the board: picking a route/direction up there points the guard at
  // that trip's return leg. Picks made inside the guard don't move the
  // board, so they are not overridden until the board selection changes.
  useEffect(() => {
    setRouteId(boardRoute.id);
    setDirIndex(returnDir);
    setFeedback(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardRoute.id, boardDirIndex]);

  const route = routes.find((r) => r.id === routeId) ?? boardRoute;
  const origin = dirIndex === 0 ? route.from : route.to;
  const dest = dirIndex === 0 ? route.to : route.from;

  const guard = useMemo(
    () => lastFerryGuard(route, dirIndex, nowMs, holidayDates),
    [route, dirIndex, nowMs, holidayDates],
  );

  const today = hktParts(nowMs).date;

  const downloadIcs = () => {
    if (!guard) return;
    const ics = buildLastFerryIcs({ route, dirIndex, guard, reminderMinutes, lang });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = lastFerryIcsFilename(route, guard);
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFeedback(
      pick(
        lang,
        `已下載日曆提醒（開船前 ${reminderMinutes} 分鐘響鬧），匯入日曆 app 即可。`,
        `Calendar reminder downloaded (alarm ${reminderMinutes} min before departure) — import it into your calendar app.`,
      ),
    );
  };

  const share = async () => {
    if (!guard) return;
    const text = lastFerryShareText(route, dirIndex, guard, lang);
    const url = typeof window !== "undefined" ? window.location.href : "";
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    if (nav && typeof nav.share === "function") {
      try {
        await nav.share({
          title: pick(lang, "尾班回程船", "Last return ferry"),
          text,
          url,
        });
        setFeedback(pick(lang, "已分享尾班船資料。", "Last-ferry details shared."));
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        /* fall through to clipboard */
      }
    }
    try {
      if (nav?.clipboard?.writeText) {
        await nav.clipboard.writeText(url ? `${text}\n${url}` : text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = url ? `${text}\n${url}` : text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      setFeedback(pick(lang, "已複製尾班船資料，可貼上分享。", "Copied — paste it anywhere to share."));
    } catch {
      setFeedback(pick(lang, "未能自動分享／複製，請手動記低尾班時間。", "Could not share or copy automatically — please note the time manually."));
    }
  };

  const countdown = guard ? countdownParts(guard.epoch, nowMs) : null;
  const countdownText = countdown
    ? `${pad2(countdown.h)}:${pad2(countdown.m)}:${pad2(countdown.s)}`
    : "--:--:--";
  const classLabel = guard ? pick(lang, DAY_LABEL[guard.cls].zh, DAY_LABEL[guard.cls].en) : "";
  const kindLabel =
    guard && guard.sailing.k !== "unknown"
      ? pick(lang, KIND_LABEL[guard.sailing.k].zh, KIND_LABEL[guard.sailing.k].en)
      : null;

  const statusText = !guard
    ? pick(lang, "此方向未來一星期都沒有班次資料。", "No sailings in this direction in the next week.")
    : guard.status === "gone-today"
      ? pick(
          lang,
          `今日尾班回程船已開出 — 下面係下一服務日（${formatHktDateShort(guard.serviceDate, lang)}）嘅尾班船。`,
          `Today's last return ferry has departed — below is the last sailing of the next service day (${formatHktDateShort(guard.serviceDate, lang)}).`,
        )
      : guard.status === "none-today"
        ? pick(
            lang,
            `今日此方向冇船（例如平日不設啟德開出班次）— 下面係下一服務日（${formatHktDateShort(guard.serviceDate, lang)}）嘅尾班船。`,
            `No sailings in this direction today — below is the last sailing of the next service day (${formatHktDateShort(guard.serviceDate, lang)}).`,
          )
        : guard.level === "critical"
          ? pick(lang, "⚠ 尾班船就快開，立即去碼頭！", "⚠ The last ferry leaves very soon — head to the pier now!")
          : guard.level === "urgent"
            ? pick(lang, "⚠ 尾班船一小時內開出，準備出發去碼頭。", "⚠ Last ferry within the hour — start heading to the pier.")
            : guard.level === "soon"
              ? pick(lang, "尾班船兩小時內開出，留意時間。", "Last ferry within two hours — keep an eye on the time.")
              : pick(lang, "仲有時間，但記住尾班船時間，唔好玩到唔記得返。", "Plenty of time — but note the last ferry so you don't get stranded.");

  return (
    <section
      className="surface-card-dark relative mt-4 overflow-hidden rounded-3xl p-4 sm:p-6"
      data-testid="last-ferry-guard"
      aria-label={pick(lang, "尾班回程守護", "Return last-ferry guard")}
    >
      <div className="pointer-events-none absolute -left-24 -top-24 h-56 w-56 rounded-full bg-amber-400/10 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-cream sm:text-xl">
              {pick(lang, "🛟 尾班回程守護", "🛟 Return Last-Ferry Guard")}
            </h2>
            <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-slate-300">
              {pick(
                lang,
                "揀回程航線同方向，即刻睇今日尾班船幾點開、仲剩幾多時間；下載日曆提醒或者分享畀同行朋友，唔好錯過尾班船瞓街。",
                "Pick your return route and direction to see today's last sailing and the time left; download a calendar reminder or share it so nobody gets stranded.",
              )}
            </p>
          </div>
          {guard && (
            <span
              data-testid="guard-level"
              data-level={guard.level}
              className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold ${LEVEL_STYLE[guard.level]}`}
            >
              {guard.status !== "upcoming"
                ? pick(lang, "今日已冇尾班船", "No more ferries today")
                : guard.level === "critical"
                  ? pick(lang, "🔴 即將開出", "🔴 Leaving very soon")
                  : guard.level === "urgent"
                    ? pick(lang, "🟠 一小時內", "🟠 Within 1 hour")
                    : guard.level === "soon"
                      ? pick(lang, "🟡 兩小時內", "🟡 Within 2 hours")
                      : pick(lang, "🟢 時間充裕", "🟢 Plenty of time")}
            </span>
          )}
        </div>

        {/* Route / direction pickers */}
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-[200px] flex-1 flex-col gap-1 sm:max-w-xs">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-brass-300">
              {pick(lang, "回程航線", "Return route")}
            </span>
            <select
              data-testid="guard-route-select"
              value={route.id}
              onChange={(e) => {
                setRouteId(e.target.value);
                setFeedback(null);
              }}
              className="w-full rounded-xl border border-white/15 bg-[#0a1830] px-3 py-2.5 text-[13px] font-semibold text-cream outline-none transition focus:border-brass-400"
            >
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {pick(lang, r.zh, r.en)}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-brass-300">
              {pick(lang, "回程方向", "Return direction")}
            </span>
            <div className="flex overflow-hidden rounded-xl border border-white/15" role="group" aria-label={pick(lang, "回程方向", "Return direction")}>
              {([0, 1] as const).map((d) => {
                const o = d === 0 ? route.from : route.to;
                const dst = d === 0 ? route.to : route.from;
                const active = dirIndex === d;
                return (
                  <button
                    key={d}
                    type="button"
                    data-testid={`guard-dir-${d}`}
                    aria-pressed={active}
                    onClick={() => {
                      setDirIndex(d);
                      setFeedback(null);
                    }}
                    className={`px-3 py-2.5 text-[12px] font-bold transition active:scale-95 ${
                      active ? "bg-brass-500 text-navy-950" : "bg-white/[0.04] text-slate-200 hover:bg-white/[0.09]"
                    }`}
                  >
                    {pick(lang, o.zh, o.en)} → {pick(lang, dst.zh, dst.en)}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-brass-300">
              {pick(lang, "日曆提醒", "Calendar alarm")}
            </span>
            <select
              data-testid="guard-reminder-select"
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(Number(e.target.value))}
              className="rounded-xl border border-white/15 bg-[#0a1830] px-3 py-2.5 text-[13px] font-semibold text-cream outline-none transition focus:border-brass-400"
            >
              {REMINDER_CHOICES.map((m) => (
                <option key={m} value={m}>
                  {pick(lang, `開船前 ${m} 分鐘`, `${m} min before`)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {guard ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-[#0a1830]/80 p-4">
                <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                  {guard.serviceDate === today
                    ? pick(lang, "今日尾班回程船", "Today's last return ferry")
                    : pick(lang, `尾班回程船 · ${formatHktDateShort(guard.serviceDate, lang)}`, `Last return ferry · ${formatHktDateShort(guard.serviceDate, lang)}`)}
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span data-testid="guard-last-time" className="tabular font-mono text-4xl font-bold text-cream">
                    {sailingTime(guard.sailing)}
                  </span>
                  {guard.nextDay && (
                    <span className="rounded bg-brass-500/20 px-1.5 py-0.5 text-[10px] font-bold text-brass-300">
                      {pick(lang, "翌日凌晨", "after midnight")}
                    </span>
                  )}
                  {kindLabel && (
                    <span className="rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                      {kindLabel}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 text-[12px] text-slate-300">
                  {pick(lang, origin.zh, origin.en)} → {pick(lang, dest.zh, dest.en)}
                  <span className="text-slate-500"> · {classLabel}{pick(lang, "班次表", " timetable")}</span>
                </div>
                <div className="text-[11px] text-slate-400">{pick(lang, origin.pierZh, origin.pierEn)}</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0a1830]/80 p-4">
                <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                  {pick(lang, "距離尾班船", "Time to last ferry")}
                </div>
                <div data-testid="guard-countdown" className="tabular mt-1 font-mono text-4xl font-bold text-brass-300">
                  {countdownText}
                </div>
                <div className="mt-1.5 text-[12px] text-slate-300">
                  {pick(
                    lang,
                    `約 ${Math.floor(guard.minsUntil / 60)} 小時 ${guard.minsUntil % 60} 分鐘後開出`,
                    `departs in about ${Math.floor(guard.minsUntil / 60)}h ${guard.minsUntil % 60}m`,
                  )}
                </div>
                <div className="text-[11px] text-slate-400">
                  {pick(
                    lang,
                    `該服務日仲有 ${guard.remainingCount} 班（連尾班）`,
                    `${guard.remainingCount} sailings left that service day (incl. the last)`,
                  )}
                  {guard.previous &&
                    pick(
                      lang,
                      ` · 尾二班 ${sailingTime(guard.previous.sailing)}`,
                      ` · second-last ${sailingTime(guard.previous.sailing)}`,
                    )}
                </div>
              </div>

              <div className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${LEVEL_STYLE[guard.level]}`}>
                <p data-testid="guard-status" className="text-[13px] font-semibold leading-relaxed">
                  {statusText}
                </p>
                {reminderMinutes >= guard.minsUntil && guard.status === "upcoming" && (
                  <p className="text-[11px] opacity-90">
                    {pick(
                      lang,
                      `留意：提醒時間（開船前 ${reminderMinutes} 分鐘）已經過咗，匯入日曆後可能會即刻響。`,
                      `Note: the ${reminderMinutes}-minute alarm time has already passed, so it may fire immediately on import.`,
                    )}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="guard-download-ics"
                onClick={downloadIcs}
                className="inline-flex items-center gap-1.5 rounded-full bg-brass-500 px-4 py-2.5 text-[13px] font-bold text-navy-950 shadow-brass transition hover:bg-brass-400 active:scale-95"
              >
                📅 {pick(lang, "下載日曆提醒 (.ics)", "Download calendar reminder (.ics)")}
              </button>
              <button
                type="button"
                data-testid="guard-share"
                onClick={share}
                className="inline-flex items-center gap-1.5 rounded-full border border-brass-500/45 bg-brass-500/10 px-4 py-2.5 text-[13px] font-bold text-brass-200 transition hover:bg-brass-500/20 active:scale-95"
              >
                {pick(lang, "分享尾班船", "Share last ferry")}
              </button>
              {feedback && (
                <span data-testid="guard-feedback" role="status" className="text-[12px] font-semibold text-emerald-300">
                  {feedback}
                </span>
              )}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              {pick(
                lang,
                "尾班時間嚟自官方時間表（運輸署／新渡輪）；颱風、暴雨或強烈季候風期間班次可能暫停或調整，出發前請向營運商確認。",
                "Last-sailing times come from the official timetables (Transport Department / Sun Ferry); services may be suspended or adjusted in severe weather — confirm with the operator before travelling.",
              )}
            </p>
          </>
        ) : (
          <p data-testid="guard-status" className="rounded-xl border border-dashed border-white/15 px-4 py-5 text-sm text-slate-300">
            {statusText}
          </p>
        )}
      </div>
    </section>
  );
}
