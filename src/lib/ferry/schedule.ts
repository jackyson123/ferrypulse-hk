import type { ClientRoute, DayClass, FerryKind, Sailing } from "./types";

/** Hong Kong is UTC+8 all year (no daylight saving). */
export const HKT_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface HktParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 0 = Sunday … 6 = Saturday */
  dow: number;
  /** YYYY-MM-DD in HKT */
  date: string;
  /** minutes since HKT midnight (fractional) */
  minutesOfDay: number;
}

/**
 * Explicit epoch + UTC+8 arithmetic for Hong Kong time.
 * Never uses toLocaleString / Intl, so Node and Chrome always agree
 * (no React hydration mismatch).
 */
export function hktParts(nowMs: number): HktParts {
  const d = new Date(nowMs + HKT_OFFSET_MS);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const second = d.getUTCSeconds();
  const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dow: d.getUTCDay(),
    date,
    minutesOfDay: hour * 60 + minute + second / 60,
  };
}

/** Epoch ms of 00:00 HKT on the given YYYY-MM-DD date. */
export function hktMidnightMs(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1) - HKT_OFFSET_MS;
}

export function addDays(date: string, delta: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function dayOfWeek(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1)).getUTCDay();
}

/** Day class actually in force on a given HKT date (public holidays follow Sunday). */
export function dayClassForDate(date: string, holidayDates: Set<string>): DayClass {
  if (holidayDates.has(date)) return "sun-ph";
  const dow = dayOfWeek(date);
  if (dow === 0) return "sun-ph";
  if (dow === 6) return "sat";
  return "mon-fri";
}

export type DayMode = "auto" | "weekday" | "holiday";

/**
 * Which timetable class the user is viewing:
 *  - auto: the class in force today (Sunday/holiday → sun-ph, Saturday → sat)
 *  - weekday ("星期一至六"): today's weekday class, Saturday keeps its Saturday rows,
 *    Sunday/holiday falls back to the Monday–Friday timetable
 *  - holiday ("星期日及公眾假期"): the Sunday & public holiday timetable
 */
export function resolveDayClass(actual: DayClass, mode: DayMode): DayClass {
  if (mode === "auto") return actual;
  if (mode === "holiday") return "sun-ph";
  return actual === "sat" ? "sat" : "mon-fri";
}

export function classForDate(date: string, holidayDates: Set<string>, mode: DayMode): DayClass {
  return resolveDayClass(dayClassForDate(date, holidayDates), mode);
}

export interface UpcomingSailing {
  s: Sailing;
  /** Service date (YYYY-MM-DD) the sailing belongs to. */
  date: string;
  cls: DayClass;
  /** Actual departure epoch ms. */
  epoch: number;
  /** Whole minutes until departure (ceil). */
  minsUntil: number;
  /** Service date equals today's HKT date. */
  today: boolean;
  /** Departure falls on the calendar day after its service date. */
  nextDay: boolean;
}

export function upcomingSailings(
  route: ClientRoute,
  dirIndex: 0 | 1,
  nowMs: number,
  holidayDates: Set<string>,
  mode: DayMode,
  count = 12,
): UpcomingSailing[] {
  const today = hktParts(nowMs).date;
  const dates = [addDays(today, -1), today, addDays(today, 1), addDays(today, 2)];
  const out: UpcomingSailing[] = [];
  const seenEpoch = new Set<number>();
  for (const date of dates) {
    const cls = classForDate(date, holidayDates, mode);
    const list = route.t[cls]?.[dirIndex] ?? [];
    const midnight = hktMidnightMs(date);
    for (const s of list) {
      const epoch = midnight + s.m * 60000 + (s.nd ? 86400000 : 0);
      if (epoch < nowMs) continue;
      if (seenEpoch.has(epoch)) continue;
      seenEpoch.add(epoch);
      out.push({
        s,
        date,
        cls,
        epoch,
        minsUntil: Math.max(0, Math.ceil((epoch - nowMs) / 60000)),
        today: date === today,
        nextDay: Boolean(s.nd),
      });
    }
  }
  out.sort((a, b) => a.epoch - b.epoch);
  return out.slice(0, count);
}

export interface TodaySchedule {
  date: string;
  cls: DayClass;
  /** All sailings of the selected class for today. */
  sailings: Sailing[];
  /** Effective minutes (m + nd*1440) for each sailing, parallel to sailings. */
  eff: number[];
  /** Upcoming sailings left today for the selected class. */
  remainingEpoch: number[];
  last: Sailing | null;
  lastEpoch: number | null;
  /** True when today's last sailing has already departed. */
  lastGone: boolean;
}

/** Timetable list for today's date viewed under the chosen day mode. */
export function todaySchedule(
  route: ClientRoute,
  dirIndex: 0 | 1,
  nowMs: number,
  holidayDates: Set<string>,
  mode: DayMode,
): TodaySchedule {
  const parts = hktParts(nowMs);
  const cls = classForDate(parts.date, holidayDates, mode);
  const sailings = route.t[cls]?.[dirIndex] ?? [];
  const midnight = hktMidnightMs(parts.date);
  const eff = sailings.map((s) => s.m + (s.nd ? 1440 : 0));
  const epochOf = (s: Sailing) => midnight + s.m * 60000 + (s.nd ? 86400000 : 0);
  const remainingEpoch = sailings.filter((s) => epochOf(s) >= nowMs).map(epochOf);
  const last = sailings.length > 0 ? sailings[sailings.length - 1] : null;
  const lastEpoch = last ? epochOf(last) : null;
  return {
    date: parts.date,
    cls,
    sailings,
    eff,
    remainingEpoch,
    last,
    lastEpoch,
    lastGone: lastEpoch !== null ? lastEpoch < nowMs : false,
  };
}

/** First upcoming sailing of a given vessel kind (fast / ordinary). */
export function nextOfKind(list: UpcomingSailing[], kind: FerryKind): UpcomingSailing | null {
  return list.find((u) => u.s.k === kind) ?? null;
}

/** Countdown text parts from epoch milliseconds. */
export function countdownParts(epochMs: number, nowMs: number): { h: number; m: number; s: number; totalSec: number } {
  const totalSec = Math.max(0, Math.floor((epochMs - nowMs) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return { h, m, s, totalSec };
}

export function formatCountdownSmart(epochMs: number, nowMs: number): string {
  const { h, m, s } = countdownParts(epochMs, nowMs);
  if (h > 0) return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
