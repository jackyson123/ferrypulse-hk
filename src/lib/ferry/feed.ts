import tdSnapshot from "../snapshots/td-snapshots.json";
import sfSnapshot from "../snapshots/sunferry-snapshots.json";
import holidaysSnapshot from "../snapshots/holidays-snapshot.json";
import hkoSnapshot from "../snapshots/hko-warnsum-snapshot.json";
import manifest from "./source-manifest.json";
import { buildRoutes, type FileStore } from "./build";
import type { DataSourceStatus, FerryDataset, HkoWarning, HolidayInfo, ClientRoute } from "./types";

const UA =
  "Mozilla/5.0 (compatible; FerryPulseHK/1.0; +https://ferrypulse-hk.vercel.app) AppleWebKit/537.36";

const CACHE_MAX_AGE_MS = 15 * 60 * 1000;

interface CoreData {
  routes: ClientRoute[];
  holidays: HolidayInfo[];
  holidaySource: "live" | "snapshot";
  warnings: HkoWarning[];
  warningSource: "live" | "snapshot";
  sources: DataSourceStatus[];
  tdCapturedAt: string;
  sunFerryCapturedAt: string;
  warningsMsg: string[];
}

interface CacheEntry {
  core: CoreData;
  storedAtMs: number;
}

let cache: CacheEntry | null = null;

export function resetFerryCache(): void {
  cache = null;
}

async function fetchText(url: string, timeoutMs: number): Promise<string> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
    headers: { "User-Agent": UA, Accept: "text/csv,application/json,text/plain,*/*" },
  });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.text();
}

function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, "");
}

export function parseHolidayJson(raw: string): HolidayInfo[] {
  const json = JSON.parse(stripBom(raw)) as {
    vcalendar?: Array<{ vevent?: Array<{ dtstart?: unknown; summary?: unknown }> }>;
  };
  const out: HolidayInfo[] = [];
  for (const cal of json.vcalendar ?? []) {
    for (const ev of cal.vevent ?? []) {
      const start = Array.isArray(ev.dtstart) ? ev.dtstart[0] : ev.dtstart;
      if (typeof start !== "string" || !/^\d{8}/.test(start)) continue;
      out.push({
        date: `${start.slice(0, 4)}-${start.slice(4, 6)}-${start.slice(6, 8)}`,
        name: typeof ev.summary === "string" ? ev.summary : "",
      });
    }
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  return out;
}

const WARNING_META: Record<string, { en: string; level: HkoWarning["level"] }> = {
  WMSGNL: { en: "Strong Monsoon Signal", level: "monsoon" },
  WTCSGNL: { en: "Tropical Cyclone Warning Signal", level: "typhoon" },
  WTMW: { en: "Tsunami Warning", level: "other" },
  WTS: { en: "Thunderstorm Warning", level: "thunderstorm" },
  WRAIN: { en: "Rainstorm Warning Signal", level: "rainstorm" },
  WRAINA: { en: "Amber Rainstorm Warning Signal", level: "rainstorm" },
  WRAINR: { en: "Red Rainstorm Warning Signal", level: "rainstorm" },
  WRAINB: { en: "Black Rainstorm Warning Signal", level: "rainstorm" },
  WCOLD: { en: "Cold Weather Warning", level: "cold" },
  WHOT: { en: "Very Hot Weather Warning", level: "hot" },
  WFROST: { en: "Frost Warning", level: "other" },
  WFIRE: { en: "Fire Danger Warning", level: "fire" },
  WFIREY: { en: "Fire Danger Warning (Yellow)", level: "fire" },
  WFIRER: { en: "Fire Danger Warning (Red)", level: "fire" },
};

const WARNING_EN_NAMES: Record<string, string> = {
  強烈季候風信號: "Strong Monsoon Signal",
  熱帶氣旋警告信號: "Tropical Cyclone Warning Signal",
  一號戒備信號: "Standby Signal No. 1",
  三號強風信號: "Strong Wind Signal No. 3",
  八號東北烈風或暴風信號: "No. 8 Northeast Gale or Storm Signal",
  八號西北烈風或暴風信號: "No. 8 Northwest Gale or Storm Signal",
  八號東南烈風或暴風信號: "No. 8 Southeast Gale or Storm Signal",
  八號西南烈風或暴風信號: "No. 8 Southwest Gale or Storm Signal",
  九號烈風或暴風風力增強信號: "Increasing Gale or Storm Signal No. 9",
  十號颶風信號: "Hurricane Signal No. 10",
  雷暴警告: "Thunderstorm Warning",
  暴雨警告信號: "Rainstorm Warning Signal",
  黃色暴雨警告信號: "Amber Rainstorm Warning",
  紅色暴雨警告信號: "Red Rainstorm Warning",
  黑色暴雨警告信號: "Black Rainstorm Warning",
  寒冷天氣警告: "Cold Weather Warning",
  酷熱天氣警告: "Very Hot Weather Warning",
  霜凍警告: "Frost Warning",
  火災危險警告: "Fire Danger Warning",
  黃色火災危險警告: "Fire Danger Warning (Yellow)",
  紅色火災危險警告: "Fire Danger Warning (Red)",
  海嘯警告: "Tsunami Warning",
};

export function parseWarnsum(raw: string): HkoWarning[] {
  const json = JSON.parse(raw) as Record<string, Record<string, unknown>>;
  const out: HkoWarning[] = [];
  for (const [key, value] of Object.entries(json)) {
    if (!value || typeof value !== "object") continue;
    const code = typeof value.code === "string" ? value.code : key;
    const name = typeof value.name === "string" ? value.name : key;
    const meta = WARNING_META[key] ?? WARNING_META[code];
    const type = typeof value.type === "string" ? value.type : undefined;
    let fullName = name;
    if ((key.startsWith("WFIRE") || key.startsWith("WRAIN")) && type && !name.startsWith(type)) {
      fullName = `${type}${name}`;
    }
    const enBase = WARNING_EN_NAMES[fullName] ?? WARNING_EN_NAMES[name] ?? meta?.en ?? name;
    out.push({
      code,
      name: fullName,
      en: enBase,
      actionCode: typeof value.actionCode === "string" ? value.actionCode : undefined,
      issueTime: typeof value.issueTime === "string" ? value.issueTime : undefined,
      updateTime: typeof value.updateTime === "string" ? value.updateTime : undefined,
      type,
      level: meta?.level ?? "other",
    });
  }
  // Ferry-relevant warnings first
  const order: Record<NonNullable<HkoWarning["level"]>, number> = {
    typhoon: 0,
    monsoon: 1,
    thunderstorm: 2,
    rainstorm: 3,
    cold: 4,
    hot: 5,
    fire: 6,
    other: 7,
  };
  out.sort((a, b) => (order[a.level ?? "other"] ?? 9) - (order[b.level ?? "other"] ?? 9));
  return out;
}

interface RunResult {
  ok: boolean;
  text?: string;
}

async function fetchPool<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next++;
      try {
        await worker(items[i]);
      } catch {
        /* individual failures are recorded by the caller */
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
}

const snapshotTdStore = (): FileStore => {
  const files = (tdSnapshot as unknown as { files: Record<string, { kind?: string; name?: string; url: string; text: string }> }).files;
  return files;
};
const snapshotSfStore = (): FileStore => {
  const files = (sfSnapshot as unknown as { files: Record<string, { kind?: string; url: string; text: string }> }).files;
  return files;
};

function holidaysFromSnapshot(): HolidayInfo[] {
  return (holidaysSnapshot as unknown as { holidays: HolidayInfo[] }).holidays;
}
function warningsFromSnapshot(): HkoWarning[] {
  return parseWarnsum(JSON.stringify((hkoSnapshot as unknown as { warnings: unknown }).warnings));
}

async function loadCore(nowMs: number): Promise<CoreData> {
  const tdSnap = snapshotTdStore();
  const sfSnap = snapshotSfStore();
  const warningsMsg: string[] = [];

  // --- live fetch: TD CSVs + Sun Ferry CSVs + holidays + HKO warnings -----
  const tdLive: Record<string, RunResult> = {};
  const sfLive: Record<string, RunResult> = {};
  let holidaysLive: RunResult = { ok: false };
  let hkoLive: RunResult = { ok: false };

  const tdPromise = fetchPool(manifest.td.files, 6, async (f) => {
    try {
      tdLive[f.key] = { ok: true, text: stripBom(await fetchText(f.url, 7000)) };
    } catch (err) {
      tdLive[f.key] = { ok: false };
      warningsMsg.push(`TD ${f.key}: ${(err as Error).message}`);
    }
  });
  const sfPromise = fetchPool(manifest.sunferry.files, 4, async (f) => {
    try {
      sfLive[f.key] = { ok: true, text: stripBom(await fetchText(f.url, 7000)) };
    } catch (err) {
      sfLive[f.key] = { ok: false };
      warningsMsg.push(`SF ${f.key}: ${(err as Error).message}`);
    }
  });
  const extras = (async () => {
    try {
      holidaysLive = { ok: true, text: await fetchText(manifest.holidays.url, 7000) };
    } catch (err) {
      warningsMsg.push(`holidays: ${(err as Error).message}`);
    }
    try {
      hkoLive = { ok: true, text: await fetchText(manifest.hko.warnsumUrl, 7000) };
    } catch (err) {
      warningsMsg.push(`hko: ${(err as Error).message}`);
    }
  })();
  await Promise.all([tdPromise, sfPromise, extras]);

  const tdStore: FileStore = {};
  let tdLiveCount = 0;
  for (const f of manifest.td.files) {
    const live = tdLive[f.key];
    if (live?.ok && live.text) {
      tdLiveCount++;
      tdStore[f.key] = { kind: f.kind, name: f.name, url: f.url, text: live.text };
    } else if (tdSnap[f.key]) {
      tdStore[f.key] = tdSnap[f.key];
    }
  }
  const sfStore: FileStore = {};
  let sfLiveCount = 0;
  for (const f of manifest.sunferry.files) {
    const live = sfLive[f.key];
    if (live?.ok && live.text) {
      sfLiveCount++;
      sfStore[f.key] = { kind: f.kind, url: f.url, text: live.text };
    } else if (sfSnap[f.key]) {
      sfStore[f.key] = sfSnap[f.key];
    }
  }

  const built = buildRoutes(tdStore, sfStore);
  warningsMsg.push(...built.warnings);

  const tdMode: DataSourceStatus["source"] =
    tdLiveCount === manifest.td.files.length ? "live" : tdLiveCount > 0 ? "mixed" : "snapshot";
  const sfMode: DataSourceStatus["source"] =
    sfLiveCount === manifest.sunferry.files.length ? "live" : sfLiveCount > 0 ? "mixed" : "snapshot";

  let holidays = holidaysFromSnapshot();
  let holidaySource: "live" | "snapshot" = "snapshot";
  if (holidaysLive.ok && holidaysLive.text) {
    try {
      const parsed = parseHolidayJson(holidaysLive.text);
      if (parsed.length > 0) {
        holidays = parsed;
        holidaySource = "live";
      }
    } catch {
      /* keep snapshot */
    }
  }
  let warnings = warningsFromSnapshot();
  let warningSource: "live" | "snapshot" = "snapshot";
  if (hkoLive.ok && hkoLive.text) {
    try {
      warnings = parseWarnsum(hkoLive.text);
      warningSource = "live";
    } catch {
      /* keep snapshot */
    }
  }

  const fetchedAt = new Date(nowMs).toISOString();
  const sources: DataSourceStatus[] = [
    {
      store: "td",
      zh: "運輸署 渡輪時間表及收費表",
      en: "Transport Department ferry timetables & fares",
      url: manifest.td.datasetUrl,
      source: tdMode,
      fetchedAt,
      ok: built.routes.length > 0,
    },
    {
      store: "sunferry",
      zh: "新渡輪官方時間表",
      en: "Sun Ferry official timetable",
      url: manifest.sunferry.datasetUrl,
      source: sfMode,
      fetchedAt,
      ok: built.routes.some((r) => r.source.timetableStore === "sunferry"),
    },
    {
      store: "holidays",
      zh: "1823 香港公眾假期",
      en: "1823 Hong Kong public holidays",
      url: manifest.holidays.url,
      source: holidaySource,
      fetchedAt,
      ok: holidays.length > 0,
    },
    {
      store: "hko",
      zh: "天文台生效警告",
      en: "HKO active warnings",
      url: manifest.hko.warnsumUrl,
      source: warningSource,
      fetchedAt,
      ok: true,
    },
  ];

  return {
    routes: built.routes,
    holidays,
    holidaySource,
    warnings,
    warningSource,
    sources,
    tdCapturedAt: (tdSnapshot as unknown as { capturedAt: string }).capturedAt,
    sunFerryCapturedAt: (sfSnapshot as unknown as { capturedAt: string }).capturedAt,
    warningsMsg,
  };
}

/**
 * Load everything the board needs. Uses a 15-minute in-memory cache; when
 * upstream endpoints hiccup it falls back to bundled official snapshots, so
 * the page never renders blank.
 */
export async function loadFerryData(nowMs = Date.now()): Promise<FerryDataset> {
  let core: CoreData | null = null;
  if (cache && nowMs - cache.storedAtMs < CACHE_MAX_AGE_MS) {
    core = cache.core;
  } else {
    core = await loadCore(nowMs);
    cache = { core, storedAtMs: nowMs };
  }
  return {
    generatedAt: new Date(nowMs).toISOString(),
    nowMs,
    timezone: "Asia/Hong_Kong",
    routes: core.routes,
    holidays: core.holidays,
    holidaySource: core.holidaySource,
    warnings: core.warnings,
    warningSource: core.warningSource,
    sources: core.sources,
    tdCapturedAt: core.tdCapturedAt,
    sunFerryCapturedAt: core.sunFerryCapturedAt,
    region: process.env.VERCEL_REGION ?? null,
  };
}
