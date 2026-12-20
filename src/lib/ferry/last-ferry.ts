import type { ClientRoute, DayClass, Sailing } from "./types";
import {
  addDays,
  dayClassForDate,
  hktMidnightMs,
  hktParts,
} from "./schedule";
import { DAY_LABEL, KIND_LABEL, formatHktDate, pick, type Lang } from "./i18n";

/**
 * Return last-ferry guard （尾班回程守護）.
 *
 * Pure logic over the timetable data already in the repo — no new external
 * data. Given a route and the direction the user will travel back in, find
 * the last sailing of today's service day (actual day class for today,
 * honouring the 1823 public-holiday list), how long is left until it, and a
 * warning level. If today's last sailing has already gone — or this
 * direction has no sailings at all today (e.g. no Kai Tak departures on
 * Mon–Fri) — roll forward to the last sailing of the next service day that
 * has any, so the guard never just goes blank.
 */

export type GuardStatus = "upcoming" | "gone-today" | "none-today";
export type GuardLevel = "ok" | "soon" | "urgent" | "critical" | "gone";

export interface LastFerryGuard {
  status: GuardStatus;
  level: GuardLevel;
  /** Service date (YYYY-MM-DD, HKT) the last sailing belongs to. */
  serviceDate: string;
  cls: DayClass;
  sailing: Sailing;
  /** Actual departure epoch ms (next calendar day when sailing.nd). */
  epoch: number;
  /** Whole minutes until departure (ceil, never negative). */
  minsUntil: number;
  /** Sailings still to depart on that service date at/after now. */
  remainingCount: number;
  /** The sailing before the last one on that service date, if any. */
  previous: { sailing: Sailing; epoch: number } | null;
  /** True when the departure falls on the calendar day after its service date. */
  nextDay: boolean;
}

/** Warning thresholds, in minutes before the last sailing. */
export const GUARD_THRESHOLDS = { soon: 120, urgent: 60, critical: 30 } as const;

export function guardLevel(status: GuardStatus, minsUntil: number): GuardLevel {
  if (status !== "upcoming") return "gone";
  if (minsUntil <= GUARD_THRESHOLDS.critical) return "critical";
  if (minsUntil <= GUARD_THRESHOLDS.urgent) return "urgent";
  if (minsUntil <= GUARD_THRESHOLDS.soon) return "soon";
  return "ok";
}

function epochOf(date: string, s: Sailing): number {
  return hktMidnightMs(date) + s.m * 60000 + (s.nd ? 86400000 : 0);
}

interface DayLast {
  date: string;
  cls: DayClass;
  sailing: Sailing;
  epoch: number;
  remainingCount: number;
  previous: { sailing: Sailing; epoch: number } | null;
}

/** Last sailing of one service date in one direction, or null if none run. */
function lastOfDay(
  route: ClientRoute,
  dirIndex: 0 | 1,
  date: string,
  holidayDates: Set<string>,
  nowMs: number,
): DayLast | null {
  const cls = dayClassForDate(date, holidayDates);
  const list = route.t[cls]?.[dirIndex] ?? [];
  if (list.length === 0) return null;
  const sorted = [...list].sort((a, b) => epochOf(date, a) - epochOf(date, b));
  const sailing = sorted[sorted.length - 1];
  const prev = sorted.length > 1 ? sorted[sorted.length - 2] : null;
  return {
    date,
    cls,
    sailing,
    epoch: epochOf(date, sailing),
    remainingCount: sorted.filter((s) => epochOf(date, s) >= nowMs).length,
    previous: prev ? { sailing: prev, epoch: epochOf(date, prev) } : null,
  };
}

export function lastFerryGuard(
  route: ClientRoute,
  dirIndex: 0 | 1,
  nowMs: number,
  holidayDates: Set<string>,
): LastFerryGuard | null {
  const today = hktParts(nowMs).date;
  const todayLast = lastOfDay(route, dirIndex, today, holidayDates, nowMs);

  if (todayLast && todayLast.epoch >= nowMs) {
    const minsUntil = Math.max(0, Math.ceil((todayLast.epoch - nowMs) / 60000));
    return {
      status: "upcoming",
      level: guardLevel("upcoming", minsUntil),
      serviceDate: todayLast.date,
      cls: todayLast.cls,
      sailing: todayLast.sailing,
      epoch: todayLast.epoch,
      minsUntil,
      remainingCount: todayLast.remainingCount,
      previous: todayLast.previous,
      nextDay: Boolean(todayLast.sailing.nd),
    };
  }

  // Today's last has gone (or none run today): next service day with sailings.
  for (let delta = 1; delta <= 7; delta += 1) {
    const date = addDays(today, delta);
    const day = lastOfDay(route, dirIndex, date, holidayDates, nowMs);
    if (!day) continue;
    const status: GuardStatus = todayLast ? "gone-today" : "none-today";
    const minsUntil = Math.max(0, Math.ceil((day.epoch - nowMs) / 60000));
    return {
      status,
      level: guardLevel(status, minsUntil),
      serviceDate: day.date,
      cls: day.cls,
      sailing: day.sailing,
      epoch: day.epoch,
      minsUntil,
      remainingCount: day.remainingCount,
      previous: day.previous,
      nextDay: Boolean(day.sailing.nd),
    };
  }
  return null;
}

/** "HH:MM" for a sailing's printed time. */
export function sailingTime(s: Sailing): string {
  const hh = Math.floor((s.m % 1440) / 60);
  const mm = s.m % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/* ------------------------------------------------------------------ */
/* .ics calendar reminder                                              */
/* ------------------------------------------------------------------ */

function icsEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Fold a content line to <= 75 octets (RFC 5545 §3.1), UTF-8 aware. */
function icsFold(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (currentBytes + bytes > limit && current.length > 0) {
      parts.push(current);
      current = ch;
      currentBytes = bytes;
    } else {
      current += ch;
      currentBytes += bytes;
    }
  }
  if (current) parts.push(current);
  return parts.join("\r\n ");
}

/** UTC timestamp in iCalendar format: YYYYMMDDTHHMMSSZ */
export function icsUtcStamp(epochMs: number): string {
  const d = new Date(epochMs);
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`
  );
}

export interface IcsOptions {
  route: ClientRoute;
  dirIndex: 0 | 1;
  guard: LastFerryGuard;
  /** Minutes before departure to fire the calendar alarm. */
  reminderMinutes: number;
  lang: Lang;
  /** Injected for deterministic tests; defaults to Date.now(). */
  nowMs?: number;
}

/**
 * Build a one-event .ics reminding the user about the last return ferry.
 * The event starts at the sailing's departure; the 30-minute block is just a
 * calendar placeholder (the timetable has no arrival time to publish), and a
 * VALARM fires `reminderMinutes` before departure.
 */
export function buildLastFerryIcs(opts: IcsOptions): string {
  const { route, dirIndex, guard, reminderMinutes, lang } = opts;
  const origin = dirIndex === 0 ? route.from : route.to;
  const dest = dirIndex === 0 ? route.to : route.from;
  const time = sailingTime(guard.sailing);
  const dateLabel = formatHktDate(guard.serviceDate, lang);
  const classLabel = pick(lang, DAY_LABEL[guard.cls].zh, DAY_LABEL[guard.cls].en);
  const kindLabel =
    guard.sailing.k !== "unknown"
      ? pick(lang, KIND_LABEL[guard.sailing.k].zh, KIND_LABEL[guard.sailing.k].en)
      : pick(lang, "渡輪", "Ferry");

  const summary = pick(
    lang,
    `尾班回程船 ${time} ${pick(lang, origin.zh, origin.en)} → ${pick(lang, dest.zh, dest.en)}`,
    `Last return ferry ${time} ${origin.en} → ${dest.en}`,
  );
  const description = pick(
    lang,
    [
      `${pick(lang, route.zh, route.en)}（${pick(lang, route.opZh, route.opEn)}）`,
      `${dateLabel} · ${classLabel}班次表 · ${kindLabel}${guard.nextDay ? "（翌日凌晨開出）" : ""}`,
      `上船碼頭：${pick(lang, origin.pierZh, origin.pierEn)}`,
      "班次以碼頭及營運商最新公佈為準，出發前請確認。— FerryPulse HK 尾班回程守護",
    ].join("\n"),
    [
      `${route.en} (${route.opEn})`,
      `${dateLabel} · ${classLabel} timetable · ${kindLabel}${guard.nextDay ? " (departs after midnight)" : ""}`,
      `Boarding pier: ${origin.pierEn}`,
      "Sailings are subject to the operator's latest notices — please confirm before travelling. — FerryPulse HK last-ferry guard",
    ].join("\n"),
  );

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FerryPulse HK//Last Ferry Guard//ZH-HK",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:last-ferry-${route.id}-${dirIndex}-${guard.epoch}@ferrypulse-hk`,
    `DTSTAMP:${icsUtcStamp(opts.nowMs ?? Date.now())}`,
    `DTSTART:${icsUtcStamp(guard.epoch)}`,
    `DTEND:${icsUtcStamp(guard.epoch + 30 * 60000)}`,
    `SUMMARY:${icsEscape(summary)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    `LOCATION:${icsEscape(pick(lang, origin.pierZh, origin.pierEn))}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `TRIGGER:-PT${Math.max(0, Math.round(reminderMinutes))}M`,
    `DESCRIPTION:${icsEscape(summary)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

export function lastFerryIcsFilename(route: ClientRoute, guard: LastFerryGuard): string {
  return `ferrypulse-last-ferry-${route.id}-${guard.serviceDate}.ics`;
}

/** Plain-text summary for Web Share / clipboard. */
export function lastFerryShareText(
  route: ClientRoute,
  dirIndex: 0 | 1,
  guard: LastFerryGuard,
  lang: Lang,
): string {
  const origin = dirIndex === 0 ? route.from : route.to;
  const dest = dirIndex === 0 ? route.to : route.from;
  const time = sailingTime(guard.sailing);
  const dateLabel = formatHktDate(guard.serviceDate, lang);
  const hours = Math.floor(guard.minsUntil / 60);
  const mins = guard.minsUntil % 60;
  const leftZh = hours > 0 ? `仲有約 ${hours} 小時 ${mins} 分鐘` : `仲有約 ${mins} 分鐘`;
  const leftEn = hours > 0 ? `about ${hours}h ${mins}m left` : `about ${mins} min left`;
  return pick(
    lang,
    `⛴ 尾班回程船：${dateLabel} ${time}${guard.nextDay ? "（翌日凌晨）" : ""} ${origin.zh} → ${dest.zh}（${route.zh}），${leftZh}。唔好錯過尾班船！— FerryPulse HK`,
    `⛴ Last return ferry: ${dateLabel} ${time}${guard.nextDay ? " (after midnight)" : ""} ${origin.en} → ${dest.en} (${route.en}), ${leftEn}. Don't miss it! — FerryPulse HK`,
  );
}
