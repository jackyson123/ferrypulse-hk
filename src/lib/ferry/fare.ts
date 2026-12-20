import type { ClientRoute, DayClass, FareClassKey, FareEntry, PassengerKey } from "./types";

export interface FareLookup {
  single: number | null;
  round: number | null;
  singleEntry?: FareEntry;
  roundEntry?: FareEntry;
}

function pick(entries: FareEntry[]): FareEntry | undefined {
  if (entries.length === 0) return undefined;
  return entries.find((e) => e.pref) ?? entries[0];
}

/** Official single / round-trip fare for one passenger on a route, day class and vessel class. */
export function fareFor(
  route: ClientRoute,
  dayClass: DayClass,
  cls: FareClassKey,
  passenger: PassengerKey,
): FareLookup {
  const base = route.fares.filter(
    (f) => f.p === passenger && f.cls === cls && f.dc.includes(dayClass),
  );
  const singleEntry = pick(base.filter((f) => f.trip === "single"));
  const roundEntry = pick(base.filter((f) => f.trip === "round"));
  return {
    single: singleEntry?.amount ?? null,
    round: roundEntry?.amount ?? null,
    singleEntry,
    roundEntry,
  };
}

/** All single-fare entries for the fare table view (grouped variants included). */
export function singleFares(
  route: ClientRoute,
  dayClass: DayClass,
  cls: FareClassKey,
  passenger: PassengerKey,
): FareEntry[] {
  return route.fares.filter(
    (f) => f.p === passenger && f.cls === cls && f.dc.includes(dayClass) && f.trip === "single",
  );
}

export function roundFares(
  route: ClientRoute,
  dayClass: DayClass,
  cls: FareClassKey,
  passenger: PassengerKey,
): FareEntry[] {
  return route.fares.filter(
    (f) => f.p === passenger && f.cls === cls && f.dc.includes(dayClass) && f.trip === "round",
  );
}

/**
 * JoyYou Card (60+) fare under the Government Public Transport Fare Concession
 * Scheme (“$2 / 20%” since 2026-04-03): adult fare ≤ HK$10 → $2; above HK$10 →
 * 20% of the adult fare rounded to the nearest $0.1. Deluxe class is excluded
 * from the scheme, so no figure is shown there.
 */
export function joyYouFare(adultSingle: number | null, cls: FareClassKey): number | null {
  if (adultSingle === null) return null;
  if (cls === "deluxe") return null;
  if (adultSingle <= 10) return 2;
  return Math.round(adultSingle * 0.2 * 10) / 10;
}

export interface GroupCounts {
  adult: number;
  child: number;
  senior: number;
  joyyou: number;
}

export type GroupKey = keyof GroupCounts;

export interface GroupLine {
  key: GroupKey;
  count: number;
  /** Fare for one passenger for the whole trip (single or return). */
  unit: number | null;
  total: number | null;
  /** True when the official round-trip ticket was applied. */
  roundApplied: boolean;
  /** True when the official fare table has no fare for this passenger. */
  missing: boolean;
}

export interface GroupResult {
  lines: GroupLine[];
  trip: "single" | "round";
  total: number | null;
  anyMissing: boolean;
  /** How much the official round-trip ticket saves vs paying 2 single fares. */
  roundSaving: number;
}

export function computeGroupFare(
  route: ClientRoute,
  dayClass: DayClass,
  cls: FareClassKey,
  counts: GroupCounts,
  trip: "single" | "round",
): GroupResult {
  const adult = fareFor(route, dayClass, cls, "adult");
  const child = fareFor(route, dayClass, cls, "child");
  const senior = fareFor(route, dayClass, cls, "senior");
  const joyUnitSingle = joyYouFare(adult.single, cls);

  const entries: Array<{
    key: GroupKey;
    count: number;
    single: number | null;
    round: number | null;
  }> = [
    { key: "adult", count: counts.adult, single: adult.single, round: adult.round },
    { key: "child", count: counts.child, single: child.single, round: child.round },
    { key: "senior", count: counts.senior, single: senior.single, round: senior.round },
    {
      key: "joyyou",
      count: counts.joyyou,
      single: joyUnitSingle,
      round: joyUnitSingle !== null ? Math.round(joyUnitSingle * 2 * 10) / 10 : null,
    },
  ];

  const lines: GroupLine[] = [];
  let total: number | null = 0;
  let anyMissing = false;
  let roundSaving = 0;

  for (const e of entries) {
    if (e.count <= 0) continue;
    const single = e.single;
    const officialRound = e.round;
    let unit: number | null = single;
    let roundApplied = false;

    if (trip === "round") {
      const twoSingles = single !== null ? Math.round(single * 2 * 100) / 100 : null;
      if (officialRound !== null && (twoSingles === null || officialRound <= twoSingles + 0.001)) {
        unit = officialRound;
        roundApplied = e.key !== "joyyou";
        if (twoSingles !== null && officialRound < twoSingles) {
          roundSaving += Math.round((twoSingles - officialRound) * e.count * 100) / 100;
        }
      } else if (twoSingles !== null) {
        unit = twoSingles;
      } else {
        unit = null;
      }
    }

    if (unit === null) {
      anyMissing = true;
      lines.push({ key: e.key, count: e.count, unit: null, total: null, roundApplied: false, missing: true });
      total = null;
      continue;
    }
    const lineTotal = Math.round(unit * e.count * 100) / 100;
    if (total !== null) total = Math.round((total + lineTotal) * 100) / 100;
    lines.push({ key: e.key, count: e.count, unit, total: lineTotal, roundApplied, missing: false });
  }

  if (lines.length === 0) total = 0;
  roundSaving = Math.round(roundSaving * 100) / 100;

  return { lines, trip, total, anyMissing, roundSaving };
}
