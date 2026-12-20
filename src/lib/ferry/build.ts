import type {
  ClientRoute,
  DayClass,
  FareClassKey,
  FareClassOption,
  FareEntry,
  PassengerKey,
  Sailing,
} from "./types";
import { ROUTES, type RouteDef, type TimetableSourceDef } from "./routes";
import {
  classifyServiceDays,
  isSchoolOnlyLabel,
  parsePrice,
  parseTimeToMinutes,
  readRecords,
} from "./parse";

export interface SnapshotFile {
  kind?: string;
  name?: string;
  url: string;
  text: string;
}

export type FileStore = Record<string, SnapshotFile>;

const DAY_KEYS: DayClass[] = ["mon-fri", "sat", "sun-ph"];

const DEFAULT_FARE_CLASS_LABELS: Record<FareClassKey, { zh: string; en: string }> = {
  flat: { zh: "單一票價", en: "Single fare" },
  ordinary: { zh: "普通船", en: "Ordinary ferry" },
  deluxe: { zh: "普通船・豪華客位", en: "Ordinary ferry · Deluxe class" },
  fast: { zh: "高速船", en: "Fast ferry" },
};

const remarkCode = (raw: string) => raw.trim().replace(/\.0+$/, "");

function parseTimetable(
  def: RouteDef,
  store: "sunferry" | "td",
  text: string,
): Record<DayClass, [Sailing[], Sailing[]]> | null {
  const src: TimetableSourceDef | undefined = def.sources.find((s) => s.store === store);
  if (!src) return null;
  const { records } = readRecords(text);
  const buckets: Record<DayClass, [Sailing[], Sailing[]]> = {
    "mon-fri": [[], []],
    sat: [[], []],
    "sun-ph": [[], []],
  };
  for (const rec of records) {
    const dir = src.dir(rec.dir, rec.origin);
    if (!dir) continue;
    const minutes = parseTimeToMinutes(rec.time);
    if (minutes === null) continue;
    const baseDays = classifyServiceDays(rec.day);
    if (baseDays.length === 0) continue;
    const remark = src.remark ? src.remark(rec.remark) : {};
    const days = remark.day ? baseDays.filter((d) => remark.day!.includes(d)) : baseDays;
    if (days.length === 0) continue;
    const kind = remark.kind ?? src.defaultKind ?? "unknown";
    const nextDay = Boolean(remark.nextDay) || Boolean(src.nextDay?.(minutes, rec.remark));
    const flags = new Set(remark.flags ?? []);
    if (remark.day) {
      if (remark.day.length === 1) flags.add(`${remark.day[0]}-only`);
      else if (remark.day.length === 2 && remark.day.includes("sat") && remark.day.includes("sun-ph")) flags.add("weekend-only");
    }
    if (isSchoolOnlyLabel(rec.day)) flags.add("school-day");
    if (rec.dir.includes("愉景灣北")) flags.add("db-north");
    if (rec.dir.includes("經 觀塘") || rec.dir.includes("經觀塘")) flags.add("via-kwuntong");
    if (rec.dir.includes("經 坪洲")) flags.add("via-peng-chau");
    const sailing: Sailing = {
      m: minutes,
      k: kind,
      ...(nextDay ? { nd: true as const } : {}),
      ...(flags.size > 0 ? { fl: Array.from(flags).sort() } : {}),
      ...(remarkCode(rec.remark) ? { rm: remarkCode(rec.remark) } : {}),
    };
    const idx = dir === "a" ? 0 : 1;
    for (const d of days) buckets[d][idx].push(sailing);
  }
  // Sort by effective time (next-day sailings after same-day sailings) & dedupe.
  for (const d of DAY_KEYS) {
    for (let i = 0; i < 2; i++) {
      const list = buckets[d][i];
      if (list.length === 0) continue;
      const seen = new Set<string>();
      const unique: Sailing[] = [];
      for (const s of list) {
        const key = `${s.m}|${s.nd ? 1 : 0}|${s.k}|${(s.fl ?? []).join(",")}`;
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(s);
      }
      unique.sort((x, y) => {
        const ex = x.m + (x.nd ? 1440 : 0);
        const ey = y.m + (y.nd ? 1440 : 0);
        if (ex !== ey) return ex - ey;
        return x.k.localeCompare(y.k);
      });
      buckets[d][i] = unique;
    }
  }
  return buckets;
}

function passengerKey(rawPassenger: string): PassengerKey | null {
  const p = rawPassenger.replace(/\s+/g, "");
  if (/3歲以下|1歲以下|三歲以下/.test(p)) return "child"; // under-3 treated as free-child note; see below
  if (/小童/.test(p)) return "child";
  if (/65歲|長者/.test(p)) return "senior";
  if (/殘疾/.test(p)) return "disabled";
  if (/成人/.test(p)) return "adult";
  return null;
}

function fareClassFromNature(nature: string): FareClassKey {
  if (/豪華/.test(nature)) return "deluxe";
  if (/普通/.test(nature)) return "ordinary";
  if (/高速|快船/.test(nature)) return "fast";
  return "flat";
}

function parseFares(def: RouteDef, text: string): FareEntry[] {
  const { records } = readRecords(text);
  const out: FareEntry[] = [];
  const seen = new Set<string>();
  for (const rec of records) {
    if (def.fareOd && !def.fareOd(rec.route)) continue;
    if (/深夜/.test(rec.passenger)) continue;
    const p = passengerKey(rec.passenger);
    if (!p) continue;
    const isSingle = /單程/.test(rec.passenger);
    const isRound = /來回/.test(rec.passenger);
    if (!isSingle && !isRound) continue;
    const trip: FareEntry["trip"] = isRound ? "round" : "single";
    // Under-3 children: skip (handled as a free-child note in the calculator).
    if (/3歲以下|1歲以下|三歲以下/.test(rec.passenger.replace(/\s+/g, ""))) continue;
    const amount = parsePrice(rec.price);
    if (amount === null) continue;
    // Fare tables without a service-day column (e.g. Inter-islands) apply every day.
    const dayClasses = rec.day ? classifyServiceDays(rec.day) : (["mon-fri", "sat", "sun-ph"] as DayClass[]);
    if (dayClasses.length === 0) continue;
    let cls: FareClassKey = "flat";
    if (def.fareClassOrder.includes("flat")) {
      cls = "flat";
    } else if (def.fareClassOrder.length > 1 || /普通|高速|豪華/.test(rec.nature)) {
      const fromNature = fareClassFromNature(rec.nature);
      cls = def.fareClassOrder.includes(fromNature) ? fromNature : "flat";
    }
    let note: string | undefined;
    let noteEn: string | undefined;
    let pref = true;
    if (def.fareVariant) {
      const v = def.fareVariant(rec.remark, rec.payment);
      if (!v) continue;
      note = v.note;
      noteEn = v.noteEn;
      pref = v.pref;
    }
    const key = `${p}|${dayClasses.join(",")}|${cls}|${trip}|${note ?? ""}|${amount}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      p,
      dc: dayClasses,
      cls,
      trip,
      amount,
      ...(note ? { note, noteEn } : {}),
      ...(pref ? { pref: true } : {}),
    });
  }
  return out;
}

function fareClassOptions(def: RouteDef): FareClassOption[] {
  const labels = def.fareClassLabels ?? {};
  return def.fareClassOrder.map((key) => ({
    key,
    zh: labels[key]?.zh ?? DEFAULT_FARE_CLASS_LABELS[key].zh,
    en: labels[key]?.en ?? DEFAULT_FARE_CLASS_LABELS[key].en,
  }));
}

export interface BuildResult {
  routes: ClientRoute[];
  usedSunFerry: Record<string, boolean>;
  usedTdFallback: Record<string, boolean>;
  warnings: string[];
}

/**
 * Build the client dataset for every route from the official CSV texts.
 * The primary timetable source is tried first; if it is missing or yields no
 * sailings, the next source (Transport Department) is used.
 */
export function buildRoutes(td: FileStore, sunferry: FileStore): BuildResult {
  const routes: ClientRoute[] = [];
  const usedSunFerry: Record<string, boolean> = {};
  const usedTdFallback: Record<string, boolean> = {};
  const warnings: string[] = [];

  for (const def of ROUTES) {
    let timetable: Record<DayClass, [Sailing[], Sailing[]]> | null = null;
    let chosen: { store: "sunferry" | "td"; key: string; url: string } | null = null;
    for (const src of def.sources) {
      const store = src.store === "sunferry" ? sunferry : td;
      const file = store[src.key];
      if (!file) continue;
      const parsed = parseTimetable(def, src.store, file.text);
      if (!parsed) continue;
      const total = DAY_KEYS.reduce((acc, d) => acc + parsed[d][0].length + parsed[d][1].length, 0);
      if (total === 0) continue;
      timetable = parsed;
      chosen = { store: src.store, key: src.key, url: file.url };
      break;
    }
    if (!timetable || !chosen) {
      warnings.push(`route ${def.id}: no timetable rows parsed`);
      continue;
    }

    const fareFile = td[def.fareKey];
    let fares: FareEntry[] = [];
    if (fareFile) {
      fares = parseFares(def, fareFile.text);
    }
    if (fares.length === 0) warnings.push(`route ${def.id}: no fare rows parsed`);

    // Sun Ferry cross-check: compare primary SF timetable with TD fallback counts.
    let checkedSunFerry = false;
    const sfSrc = def.sources.find((s) => s.store === "sunferry");
    const tdSrc = def.sources.find((s) => s.store === "td");
    if (sfSrc && sunferry[sfSrc.key] && tdSrc && td[tdSrc.key]) {
      checkedSunFerry = true;
    }
    usedSunFerry[def.id] = chosen.store === "sunferry";
    usedTdFallback[def.id] = chosen.store === "td" && Boolean(sfSrc);

    routes.push({
      id: def.id,
      zh: def.zh,
      en: def.en,
      region: def.region,
      opZh: def.opZh,
      opEn: def.opEn,
      opShortZh: def.opShortZh,
      opShortEn: def.opShortEn,
      from: def.from,
      to: def.to,
      ...(def.viaZh ? { viaZh: def.viaZh } : {}),
      ...(def.viaEn ? { viaEn: def.viaEn } : {}),
      ...(def.mapPts ? { mapPts: def.mapPts } : {}),
      journeyZh: def.journeyZh,
      journeyEn: def.journeyEn,
      color: def.color,
      board: def.board,
      ...(def.vesselZh ? { vesselZh: def.vesselZh } : {}),
      ...(def.vesselEn ? { vesselEn: def.vesselEn } : {}),
      ...(def.notesZh ? { notesZh: def.notesZh } : {}),
      ...(def.notesEn ? { notesEn: def.notesEn } : {}),
      t: timetable,
      fares,
      fareClasses: fareClassOptions(def),
      source: {
        timetableKey: chosen.key,
        timetableUrl: chosen.url,
        timetableStore: chosen.store,
        fareKey: def.fareKey,
        fareUrl: fareFile?.url ?? "",
        ...(sfSrc && def.sources.some((s) => s.store === "td")
          ? { checkKey: tdSrc?.key }
          : {}),
      },
      ...(checkedSunFerry ? { checkedSunFerry: true } : {}),
    });
  }

  return { routes, usedSunFerry, usedTdFallback, warnings };
}
