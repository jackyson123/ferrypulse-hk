import { describe, expect, it } from "vitest";
import tdSnapshot from "../src/lib/snapshots/td-snapshots.json";
import sfSnapshot from "../src/lib/snapshots/sunferry-snapshots.json";
import holidaysSnapshot from "../src/lib/snapshots/holidays-snapshot.json";
import { buildRoutes, type FileStore } from "../src/lib/ferry/build";
import type { ClientRoute, Sailing } from "../src/lib/ferry/types";
import {
  buildLastFerryIcs,
  guardLevel,
  icsUtcStamp,
  lastFerryGuard,
  lastFerryIcsFilename,
  lastFerryShareText,
} from "../src/lib/ferry/last-ferry";

const tdStore = (tdSnapshot as unknown as { files: FileStore }).files;
const sfStore = (sfSnapshot as unknown as { files: FileStore }).files;
const built = buildRoutes(tdStore, sfStore);
const holidays = (holidaysSnapshot as unknown as { holidays: Array<{ date: string }> }).holidays;
const holidaySet = new Set(holidays.map((h) => h.date));

/** Epoch ms for an HKT wall-clock time. */
const hkt = (y: number, mo: number, d: number, h: number, mi = 0) =>
  Date.UTC(y, mo - 1, d, h - 8, mi);

function syntheticRoute(): ClientRoute {
  const sail = (h: number, m: number, extra: Partial<Sailing> = {}): Sailing => ({
    m: h * 60 + m,
    k: "unknown",
    ...extra,
  });
  const stop = (zh: string, en: string) => ({
    id: en.toLowerCase(),
    zh,
    en,
    pierZh: `${zh}碼頭`,
    pierEn: `${en} Pier`,
    lat: 22.3,
    lng: 114.1,
  });
  return {
    id: "synthetic",
    zh: "甲 ↔ 乙",
    en: "Alpha ↔ Beta",
    region: "islands",
    opZh: "測試營運商",
    opEn: "Test Operator",
    opShortZh: "測試",
    opShortEn: "Test",
    from: stop("甲", "Alpha"),
    to: stop("乙", "Beta"),
    journeyZh: "約 30 分鐘",
    journeyEn: "about 30 min",
    color: "#000000",
    board: "single",
    t: {
      // Return direction (1 = Beta → Alpha): last weekday sailing 23:30,
      // Saturday last 22:00, Sunday/PH direction 1 has no sailings at all.
      "mon-fri": [[sail(8, 0)], [sail(9, 0), sail(21, 0), sail(23, 30)]],
      sat: [[sail(8, 0)], [sail(9, 0), sail(22, 0)]],
      "sun-ph": [[sail(8, 0)], []],
    },
    fares: [],
    fareClasses: [],
    source: {
      timetableKey: "x",
      timetableUrl: "https://example.invalid/x",
      timetableStore: "td",
      fareKey: "y",
      fareUrl: "https://example.invalid/y",
    },
  };
}

describe("lastFerryGuard", () => {
  const route = syntheticRoute();
  const noHolidays = new Set<string>();

  it("finds today's last return sailing with countdown and remaining count", () => {
    // Monday 2026-12-21 12:00 HKT, return direction Beta → Alpha.
    const g = lastFerryGuard(route, 1, hkt(2026, 12, 21, 12), noHolidays);
    expect(g).not.toBeNull();
    expect(g!.status).toBe("upcoming");
    expect(g!.level).toBe("ok");
    expect(g!.serviceDate).toBe("2026-12-21");
    expect(g!.cls).toBe("mon-fri");
    expect(g!.sailing.m).toBe(23 * 60 + 30);
    expect(g!.minsUntil).toBe(11 * 60 + 30);
    expect(g!.remainingCount).toBe(2); // 21:00 + 23:30
    expect(g!.previous?.sailing.m).toBe(21 * 60);
  });

  it("escalates warning level as the last ferry approaches", () => {
    expect(guardLevel("upcoming", 121)).toBe("ok");
    expect(guardLevel("upcoming", 120)).toBe("soon");
    expect(guardLevel("upcoming", 61)).toBe("soon");
    expect(guardLevel("upcoming", 60)).toBe("urgent");
    expect(guardLevel("upcoming", 31)).toBe("urgent");
    expect(guardLevel("upcoming", 30)).toBe("critical");
    expect(guardLevel("gone-today", 999)).toBe("gone");

    const g = lastFerryGuard(route, 1, hkt(2026, 12, 21, 23, 10), noHolidays);
    expect(g!.level).toBe("critical");
    expect(g!.remainingCount).toBe(1);
  });

  it("rolls to the next service day once today's last ferry has gone", () => {
    // Monday 23:45 HKT — 23:30 has departed; Tuesday is also mon-fri.
    const g = lastFerryGuard(route, 1, hkt(2026, 12, 21, 23, 45), noHolidays);
    expect(g!.status).toBe("gone-today");
    expect(g!.level).toBe("gone");
    expect(g!.serviceDate).toBe("2026-12-22");
    expect(g!.sailing.m).toBe(23 * 60 + 30);
    expect(g!.minsUntil).toBe(23 * 60 + 45);
  });

  it("skips service days with no sailings in this direction", () => {
    // Sunday 2026-12-20: direction 1 has no sun-ph sailings; Monday is next.
    const g = lastFerryGuard(route, 1, hkt(2026, 12, 20, 12), noHolidays);
    expect(g!.status).toBe("none-today");
    expect(g!.serviceDate).toBe("2026-12-21");
    expect(g!.cls).toBe("mon-fri");
  });

  it("uses the public-holiday timetable on a holiday", () => {
    // Friday 2026-12-25 is Christmas in the real 1823 list → sun-ph class,
    // direction 1 empty; 26th is also a public holiday and 27th is Sunday,
    // so it rolls to Monday 2026-12-28 (mon-fri, 23:30).
    expect(holidaySet.has("2026-12-25")).toBe(true);
    expect(holidaySet.has("2026-12-26")).toBe(true);
    const g = lastFerryGuard(route, 1, hkt(2026, 12, 25, 12), holidaySet);
    expect(g!.status).toBe("none-today");
    expect(g!.serviceDate).toBe("2026-12-28");
    expect(g!.cls).toBe("mon-fri");
    expect(g!.sailing.m).toBe(23 * 60 + 30);
  });

  it("works on real snapshot data: Cheung Chau → Central return guard", () => {
    const cc = built.routes.find((r) => r.id === "central-cheungchau")!;
    const g = lastFerryGuard(cc, 1, hkt(2026, 12, 21, 12), holidaySet);
    expect(g).not.toBeNull();
    expect(g!.status).toBe("upcoming");
    expect(g!.serviceDate).toBe("2026-12-21");
    // The guard's sailing is the maximum-epoch sailing of that day/direction.
    const list = cc.t["mon-fri"][1];
    const maxM = Math.max(...list.map((s) => s.m + (s.nd ? 1440 : 0)));
    expect(g!.sailing.m + (g!.sailing.nd ? 1440 : 0)).toBe(maxM);
    expect(g!.remainingCount).toBeGreaterThan(0);
    expect(g!.epoch).toBeGreaterThan(hkt(2026, 12, 21, 12));
  });
});

describe("buildLastFerryIcs", () => {
  const route = syntheticRoute();
  const guard = lastFerryGuard(route, 1, hkt(2026, 12, 21, 12), new Set())!;

  it("emits a valid VEVENT with UTC start and a VALARM", () => {
    const ics = buildLastFerryIcs({
      route,
      dirIndex: 1,
      guard,
      reminderMinutes: 60,
      lang: "zh",
      nowMs: hkt(2026, 12, 21, 12),
    });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("VERSION:2.0");
    // 23:30 HKT = 15:30 UTC on 2026-12-21.
    expect(ics).toContain("DTSTART:20261221T153000Z");
    expect(ics).toContain("DTEND:20261221T160000Z");
    expect(ics).toContain("TRIGGER:-PT60M");
    expect(ics).toContain("BEGIN:VALARM");
    expect(ics).toContain("尾班回程船 23:30");
    expect(ics).toContain("乙 → 甲");
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    // No bare LF line endings.
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
    // Every physical line is within the 75-octet limit.
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });

  it("honours the chosen reminder lead time and filename", () => {
    const ics = buildLastFerryIcs({ route, dirIndex: 1, guard, reminderMinutes: 30, lang: "en" });
    expect(ics).toContain("TRIGGER:-PT30M");
    expect(ics).toContain("Last return ferry 23:30 Beta");
    expect(lastFerryIcsFilename(route, guard)).toBe("ferrypulse-last-ferry-synthetic-2026-12-21.ics");
  });

  it("formats UTC stamps", () => {
    expect(icsUtcStamp(Date.UTC(2026, 11, 21, 15, 30, 0))).toBe("20261221T153000Z");
  });
});

describe("lastFerryShareText", () => {
  it("summarises route, time and time left in both languages", () => {
    const route = syntheticRoute();
    const guard = lastFerryGuard(route, 1, hkt(2026, 12, 21, 12), new Set())!;
    const zh = lastFerryShareText(route, 1, guard, "zh");
    expect(zh).toContain("尾班回程船");
    expect(zh).toContain("23:30");
    expect(zh).toContain("乙 → 甲");
    expect(zh).toContain("11 小時 30 分鐘");
    const en = lastFerryShareText(route, 1, guard, "en");
    expect(en).toContain("Last return ferry");
    expect(en).toContain("Beta → Alpha");
  });
});
