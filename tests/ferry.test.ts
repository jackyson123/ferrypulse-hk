import { describe, expect, it } from "vitest";
import tdSnapshot from "../src/lib/snapshots/td-snapshots.json";
import sfSnapshot from "../src/lib/snapshots/sunferry-snapshots.json";
import holidaysSnapshot from "../src/lib/snapshots/holidays-snapshot.json";
import { buildRoutes, type FileStore } from "../src/lib/ferry/build";
import {
  classifyServiceDays,
  parseCsv,
  parsePrice,
  parseTimeToMinutes,
  readRecords,
} from "../src/lib/ferry/parse";
import {
  addDays,
  dayClassForDate,
  hktMidnightMs,
  hktParts,
  resolveDayClass,
  todaySchedule,
  upcomingSailings,
} from "../src/lib/ferry/schedule";
import { computeGroupFare, fareFor, joyYouFare } from "../src/lib/ferry/fare";
import { parseHolidayJson, parseWarnsum } from "../src/lib/ferry/feed";
import hkoSnapshot from "../src/lib/snapshots/hko-warnsum-snapshot.json";
const tdStore = (tdSnapshot as unknown as { files: FileStore }).files;
const sfStore = (sfSnapshot as unknown as { files: FileStore }).files;
const built = buildRoutes(tdStore, sfStore);
const route = (id: string) => {
  const r = built.routes.find((x) => x.id === id);
  if (!r) throw new Error(`missing route ${id}`);
  return r;
};

const holidays = (holidaysSnapshot as unknown as { holidays: Array<{ date: string; name: string }> }).holidays;
const holidaySet = new Set(holidays.map((h) => h.date));

it("parses the 1823 tc.json holiday feed", () => {
  const raw = JSON.stringify({
    vcalendar: [
      {
        vevent: [
          { dtstart: ["20261225", { value: "DATE" }], summary: "聖誕節" },
          { dtstart: ["20261226", { value: "DATE" }], summary: "聖誕節後第一個周日" },
        ],
      },
    ],
  });
  expect(parseHolidayJson(raw)).toEqual([
    { date: "2026-12-25", name: "聖誕節" },
    { date: "2026-12-26", name: "聖誕節後第一個周日" },
  ]);
});

describe("CSV / time / day parsing", () => {
  it("parses every time format used by the official CSVs", () => {
    expect(parseTimeToMinutes("6:10 a.m.")).toBe(370);
    expect(parseTimeToMinutes("12:30 a.m.")).toBe(30);
    expect(parseTimeToMinutes("1:15 p.m.")).toBe(13 * 60 + 15);
    expect(parseTimeToMinutes("12:00 noon")).toBe(720);
    expect(parseTimeToMinutes("7 a.m.")).toBe(420);
    expect(parseTimeToMinutes("10.40 am")).toBe(640);
    expect(parseTimeToMinutes("12:30:00 a.m.")).toBe(30);
    expect(parseTimeToMinutes("7:00 p.m..")).toBe(19 * 60);
    expect(parseTimeToMinutes("13:10 p.m.")).toBe(13 * 60 + 10);
    expect(parseTimeToMinutes("00:30 a.m.")).toBe(30);
    expect(parseTimeToMinutes("23:45 p.m.")).toBe(23 * 60 + 45);
    expect(parseTimeToMinutes("上午7:00")).toBe(420);
    expect(parseTimeToMinutes("下午12:45")).toBe(12 * 60 + 45);
    expect(parseTimeToMinutes("1 p.m")).toBe(13 * 60);
    expect(parseTimeToMinutes("12:03 noon")).toBe(12 * 60 + 3);
    expect(parseTimeToMinutes("按需求而定")).toBeNull();
  });

  it("classifies service-day labels", () => {
    expect(classifyServiceDays("星期一至六 (公眾假期除外)")).toEqual(["mon-fri", "sat"]);
    expect(classifyServiceDays("星期日及公眾假期")).toEqual(["sun-ph"]);
    expect(classifyServiceDays("每日")).toEqual(["mon-fri", "sat", "sun-ph"]);
    expect(classifyServiceDays("星期一至五 (公眾假期除外)")).toEqual(["mon-fri"]);
    expect(classifyServiceDays("星期六 (公眾假期除外)")).toEqual(["sat"]);
    expect(classifyServiceDays("星期六,日及公眾假期")).toEqual(["sat", "sun-ph"]);
    expect(classifyServiceDays("星期六、星期日及公眾假期")).toEqual(["sat", "sun-ph"]);
    expect(classifyServiceDays("星期一至星期五 (公眾假期除外)")).toEqual(["mon-fri"]);
    expect(classifyServiceDays("星期一至星期六（公眾假期除外）")).toEqual(["mon-fri", "sat"]);
    expect(classifyServiceDays("星期一 至 星期一至五 (公眾假期除外)")).toEqual(["mon-fri"]);
    expect(classifyServiceDays("星期一至星期五（只限上課日）")).toEqual(["mon-fri"]);
    expect(classifyServiceDays("星期一至五(學校假期除外)")).toEqual(["mon-fri"]);
    expect(classifyServiceDays("按需求而定")).toEqual([]);
  });

  it("parses prices", () => {
    expect(parsePrice("$24.10")).toBeCloseTo(24.1);
    expect(parsePrice("16.7")).toBeCloseTo(16.7);
    expect(parsePrice("免費")).toBe(0);
    expect(parsePrice("不適用")).toBeNull();
  });

  it("parses quoted CSV and tab-separated CSV", () => {
    const rows = parseCsv('a,"b,c",d\r\n1,"x "" y",2\r\n');
    expect(rows[0]).toEqual(["a", "b,c", "d"]);
    expect(rows[1]).toEqual(["1", 'x " y', "2"]);
    const tsv = parseCsv("方向\t服務日子\t服務時段\t備註\n香港仔 至 索罟灣\t每日\t6:40 a.m.\t\n");
    expect(tsv[1][0]).toBe("香港仔 至 索罟灣");
    const recs = readRecords(readText("ferry_abd_skw_timetable_chi.csv"));
    expect(recs.records.length).toBeGreaterThan(70);
    expect(recs.records[0].dir).toContain("香港仔");
  });
});

function readText(key: string): string {
  return tdStore[key].text;
}

describe("route building from official snapshots", () => {
  it("builds all 20 routes without warnings", () => {
    expect(built.routes.length).toBe(20);
    expect(built.warnings).toEqual([]);
  });

  it("every route has sailings and fares", () => {
    for (const r of built.routes) {
      const total = (Object.keys(r.t) as Array<keyof typeof r.t>).reduce(
        (acc, k) => acc + r.t[k][0].length + r.t[k][1].length,
        0,
      );
      expect(total, r.id).toBeGreaterThan(0);
      expect(r.fares.length, r.id).toBeGreaterThan(0);
      expect(r.fareClasses.length, r.id).toBeGreaterThan(0);
    }
  });

  it("uses Sun Ferry official CSV as primary for the five Sun Ferry routes", () => {
    for (const id of [
      "central-cheungchau",
      "central-muiwo",
      "interislands",
      "northpoint-hunghom",
      "northpoint-kowlooncity",
    ]) {
      expect(route(id).source.timetableStore, id).toBe("sunferry");
      expect(route(id).checkedSunFerry, id).toBe(true);
    }
  });
});

describe("Central ↔ Cheung Chau timetable & fares", () => {
  const r = route("central-cheungchau");

  it("weekday morning sailings carry correct vessel kinds", () => {
    const fri = r.t["mon-fri"][0];
    const find = (h: number, m: number) => fri.find((s) => s.m === h * 60 + m);
    expect(find(6, 10)?.k).toBe("ordinary");
    expect(find(7, 0)?.k).toBe("fast");
    expect(find(7, 40)?.k).toBe("ordinary");
    // 08:10 from Cheung Chau is a fast ferry on Mon–Sat per Sun Ferry's current official timetable.
    const back = r.t["mon-fri"][1];
    expect(back.find((s) => s.m === 8 * 60 + 10)?.k).toBe("fast");
    // 18:30 Mon-Fri only fast ferry; 19:30 Saturday-only ordinary; 19:40 Mon-Fri ordinary
    expect(find(18, 30)).toMatchObject({ k: "fast", fl: ["mon-fri-only"] });
    for (const s of r.t["sat"][0]) {
      expect(s.m).not.toBe(18 * 60 + 30);
      expect(s.m).not.toBe(19 * 60 + 40);
    }
    expect(r.t["sat"][0].find((s) => s.m === 19 * 60 + 30)).toMatchObject({ k: "ordinary" });
    expect(r.t["sat"][0].find((s) => s.m === 19 * 60 + 30)?.fl).toContain("sat-only");
    expect(r.t["mon-fri"][0].find((s) => s.m === 19 * 60 + 40)?.fl).toContain("mon-fri-only");
    expect(r.t["mon-fri"][0].find((s) => s.m === 19 * 60 + 30)).toBeUndefined();
  });

  it("12:30 a.m. is marked as next calendar day", () => {
    for (const dc of ["mon-fri", "sat", "sun-ph"] as const) {
      const last = r.t[dc][0][r.t[dc][0].length - 1];
      expect(last.m).toBe(30);
      expect(last.nd).toBe(true);
    }
  });

  it("Sunday / public holiday timetable differs from weekday", () => {
    const sun = r.t["sun-ph"][0];
    expect(sun.find((s) => s.m === 6 * 60 + 30)?.k).toBe("ordinary");
    expect(sun.find((s) => s.m === 7 * 60 + 0)?.k).toBe("fast");
  });

  it("official fares for ordinary / deluxe / fast", () => {
    expect(fareFor(r, "mon-fri", "ordinary", "adult").single).toBeCloseTo(16.7);
    expect(fareFor(r, "sun-ph", "ordinary", "adult").single).toBeCloseTo(24.8);
    expect(fareFor(r, "mon-fri", "deluxe", "adult").single).toBeCloseTo(26.1);
    expect(fareFor(r, "mon-fri", "fast", "adult").single).toBeCloseTo(32.9);
    expect(fareFor(r, "sun-ph", "fast", "adult").single).toBeCloseTo(47.6);
    expect(fareFor(r, "sun-ph", "ordinary", "child").single).toBeCloseTo(12.4);
    expect(fareFor(r, "sun-ph", "ordinary", "senior").single).toBeCloseTo(12.4);
    expect(fareFor(r, "sun-ph", "ordinary", "adult").round).toBeCloseTo(32.0);
  });
});

describe("Hong Kong time & day classes", () => {
  it("computes HKT parts from epoch without locale APIs", () => {
    const now = Date.UTC(2026, 11, 20, 1, 33, 0); // 2026-12-20 09:33 HKT (Sunday)
    const p = hktParts(now);
    expect(p.date).toBe("2026-12-20");
    expect(p.hour).toBe(9);
    expect(p.minute).toBe(33);
    expect(p.dow).toBe(0);
    expect(hktMidnightMs("2026-12-20")).toBe(Date.UTC(2026, 11, 19, 16, 0, 0));
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("auto-detects Sundays and public holidays via the 1823 list", () => {
    expect(holidaySet.has("2026-12-25")).toBe(true);
    expect(dayClassForDate("2026-12-20", holidaySet)).toBe("sun-ph"); // Sunday
    expect(dayClassForDate("2026-12-25", holidaySet)).toBe("sun-ph"); // Christmas, Friday
    expect(dayClassForDate("2026-12-19", holidaySet)).toBe("sat");
    expect(dayClassForDate("2026-12-21", holidaySet)).toBe("mon-fri");
    expect(resolveDayClass("sun-ph", "weekday")).toBe("mon-fri");
    expect(resolveDayClass("sat", "weekday")).toBe("sat");
    expect(resolveDayClass("mon-fri", "holiday")).toBe("sun-ph");
  });

  it("upcoming sailings roll over to the next day and flag next-day sailings", () => {
    const now = Date.now(); // real clock — only structural checks
    const list = upcomingSailings(route("central-cheungchau"), 0, now, holidaySet, "auto", 8);
    expect(list.length).toBeGreaterThan(0);
    for (let i = 1; i < list.length; i++) {
      expect(list[i].epoch).toBeGreaterThanOrEqual(list[i - 1].epoch);
    }
    // Late at night (23:50 HKT on a weekday) the 12:30 a.m. next-day sailing is next.
    const late = Date.UTC(2026, 11, 21, 15, 50, 0); // 2026-12-21 23:50 HKT Monday
    const lateList = upcomingSailings(route("central-cheungchau"), 0, late, holidaySet, "auto", 4);
    expect(lateList[0].s.m).toBe(30);
    expect(lateList[0].nextDay).toBe(true);
    expect(lateList[0].epoch - late).toBe(40 * 60 * 1000);
  });
});

describe("group fare calculator", () => {
  const r = route("central-cheungchau");

  it("computes single and return totals with official day-return fare", () => {
    const res = computeGroupFare(r, "sun-ph", "ordinary", { adult: 2, child: 1, senior: 0, joyyou: 0 }, "single");
    // 2 × 24.8 + 1 × 12.4 = 62.0
    expect(res.total).toBeCloseTo(62.0);
    const ret = computeGroupFare(r, "sun-ph", "ordinary", { adult: 2, child: 1, senior: 0, joyyou: 0 }, "round");
    // adult 假日來回票 32.0 × 2 + child 16.0 × 1 = 80.0
    expect(ret.total).toBeCloseTo(80.0);
    expect(ret.roundSaving).toBeGreaterThan(0);
  });

  it("applies the $2 / 20% JoyYou formula", () => {
    expect(joyYouFare(24.8, "ordinary")).toBe(5);
    expect(joyYouFare(32.9, "fast")).toBe(6.6);
    expect(joyYouFare(10, "flat")).toBe(2);
    expect(joyYouFare(24.8, "deluxe")).toBeNull();
    const res = computeGroupFare(r, "sun-ph", "ordinary", { adult: 0, child: 0, senior: 0, joyyou: 1 }, "single");
    expect(res.total).toBe(5);
  });

  it("reports missing passenger categories instead of inventing fares", () => {
    const dbpc = route("discoverybay-pengchau");
    const res = computeGroupFare(dbpc, "mon-fri", "flat", { adult: 1, child: 0, senior: 1, joyyou: 0 }, "single");
    expect(res.anyMissing).toBe(true);
    expect(res.total).toBeNull();
  });
});

describe("HKO warnings snapshot", () => {
  it("parses active warnings from the official warnsum payload", () => {
    const warnings = parseWarnsum(JSON.stringify((hkoSnapshot as unknown as { warnings: unknown }).warnings));
    expect(warnings.length).toBeGreaterThan(0);
    const monsoon = warnings.find((w) => w.code === "WMSGNL");
    expect(monsoon?.name).toBe("強烈季候風信號");
    expect(monsoon?.level).toBe("monsoon");
    expect(monsoon?.en).toBe("Strong Monsoon Signal");
  });
});

describe("Spot checks of other routes", () => {
  it("North Point ↔ Hung Hom uses the fresher Sun Ferry split (Mon–Fri / Sat–Sun–PH)", () => {
    const r = route("northpoint-hunghom");
    expect(r.t["mon-fri"][0].length + r.t["mon-fri"][1].length).toBe(43);
    expect(r.t["sat"][0].length + r.t["sat"][1].length).toBe(47);
    expect(r.t["sun-ph"][0].length + r.t["sun-ph"][1].length).toBe(47);
    expect(r.t["mon-fri"][0].length).toBeGreaterThan(15);
  });

  it("Inter-islands departs Peng Chau for Cheung Chau and Cheung Chau for Peng Chau", () => {
    const r = route("interislands");
    expect(r.t["mon-fri"][0][0].m).toBe(5 * 60 + 40);
    expect(r.t["mon-fri"][1][0].m).toBe(6 * 60 + 35);
    expect(r.t["mon-fri"][0].length).toBeGreaterThan(8);
  });

  it("Tuen Mun ↔ Tai O marks ordinary sailings and keeps both ends", () => {
    const r = route("tuenmun-taio");
    const all = r.t["sat"][0];
    expect(all.some((s) => s.k === "ordinary")).toBe(true);
    expect(all.some((s) => s.k === "fast")).toBe(true);
    expect(r.t["sat"][1].length).toBeGreaterThan(5);
    expect(all[0].m).toBeLessThan(12 * 60);
  });

  it("availability guard: todaySchedule handles late-night rollover", () => {
    const late = Date.UTC(2026, 11, 21, 15, 55, 0); // 23:55 HKT Monday
    const s = todaySchedule(route("central-cheungchau"), 0, late, holidaySet, "auto");
    expect(s.cls).toBe("mon-fri");
    expect(s.remainingEpoch.length).toBeGreaterThan(0);
    const later = Date.UTC(2026, 11, 21, 16, 40, 0); // 00:40 HKT Tuesday
    const s2 = todaySchedule(route("central-cheungchau"), 0, later, holidaySet, "auto");
    expect(s2.cls).toBe("mon-fri");
    expect(s2.remainingEpoch.length).toBeGreaterThan(0);
  });
});
