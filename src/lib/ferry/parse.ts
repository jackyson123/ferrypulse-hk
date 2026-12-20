import type { DayClass } from "./types";

/** Remove the UTF-8 BOM that some government CSV exports carry. */
export function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, "");
}

/**
 * Minimal RFC-4180-ish CSV parser. Handles quoted cells, doubled quotes,
 * CRLF/LF and both comma and tab delimiters (the Transport Department mixes
 * a few tab-separated files into its .csv exports).
 */
export function parseCsv(text: string): string[][] {
  const clean = stripBom(text).replace(/\r\n?/g, "\n");
  const firstLine = clean.split("\n", 1)[0] ?? "";
  const delim = firstLine.includes("\t") && !firstLine.includes(",") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delim) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim().length > 0)) rows.push(row);
  }
  return rows;
}

/** Traditional-Chinese normalisation for the occasional Simplified export. */
function toTrad(value: string): string {
  return value
    .replace(/服务/g, "服務")
    .replace(/时/g, "時")
    .replace(/间/g, "間")
    .replace(/备注/g, "備註")
    .replace(/众/g, "眾")
    .replace(/环/g, "環")
    .replace(/长/g, "長")
    .replace(/门/g, "門")
    .replace(/湾/g, "灣")
    .replace(/头/g, "頭")
    .replace(/龙/g, "龍")
    .replace(/东/g, "東")
    .replace(/涌/g, "涌")
    .replace(/线/g, "線")
    .replace(/号/g, "號")
    .replace(/码/g, "碼")
    .replace(/开/g, "開")
    .replace(/发/g, "發")
    .replace(/达/g, "達")
    .replace(/园/g, "園")
    .replace(/乐/g, "樂")
    .replace(/圣/g, "聖")
    .replace(/岛/g, "島")
    .replace(/屿/g, "嶼")
    .replace(/银/g, "銀")
    .replace(/矿/g, "礦")
    .replace(/鲗/g, "鰂")
    .replace(/鱼/g, "魚")
    .replace(/围/g, "圍")
    .replace(/岗/g, "崗")
    .replace(/榄/g, "欖")
    .replace(/荃/g, "荃")
    .replace(/线/g, "線");
}

export function normalizeText(value: string): string {
  return toTrad(stripBom(value)).replace(/\u00a0/g, " ").replace(/^"|"$/g, "").trim();
}

/** Collapse whitespace so direction labels compare reliably. */
export function compact(value: string): string {
  return normalizeText(value).replace(/\s+/g, "").replace(/，/g, ",");
}

export type FareColumn =
  | "dir"
  | "day"
  | "time"
  | "remark"
  | "origin"
  | "route"
  | "passenger"
  | "nature"
  | "payment"
  | "price";

const HEADER_SYNONYMS: Record<FareColumn, string[]> = {
  dir: ["方向"],
  day: ["服務日子", "時段"],
  time: ["服務時段", "班次", "開出時間"],
  remark: ["備註"],
  origin: ["出發地"],
  route: ["航線"],
  passenger: ["乘客"],
  nature: ["服務性質"],
  payment: ["付款方法"],
  price: ["收費(港幣)", "收費（港幣）", "收費(港幣)收費(儲程)"],
};

export interface CsvRecord {
  dir: string;
  day: string;
  time: string;
  remark: string;
  origin: string;
  route: string;
  passenger: string;
  nature: string;
  payment: string;
  price: string;
}

/** Convert a CSV text into records keyed by semantic columns. */
export function readRecords(text: string): { header: string[]; records: CsvRecord[] } {
  const rows = parseCsv(text);
  if (rows.length === 0) return { header: [], records: [] };
  const header = rows[0].map((h) => normalizeText(h).replace(/\s+/g, ""));
  const index: Partial<Record<FareColumn, number>> = {};
  for (const key of Object.keys(HEADER_SYNONYMS) as FareColumn[]) {
    const synonyms = HEADER_SYNONYMS[key].map((s) => s.replace(/\s+/g, ""));
    const i = header.findIndex((h) => synonyms.includes(h));
    if (i >= 0) index[key] = i;
  }
  // Positional fallback for timetables whose header uses an unexpected label.
  if (index.dir === undefined || index.day === undefined) {
    if (header.length >= 3 && header[0] === "方向") {
      index.dir ??= 0;
      index.day ??= 1;
      index.time ??= 2;
      index.remark ??= 3;
    }
  }
  const records: CsvRecord[] = [];
  for (const r of rows.slice(1)) {
    const get = (k: FareColumn) => (index[k] !== undefined ? normalizeText(r[index[k] as number] ?? "") : "");
    const rec: CsvRecord = {
      dir: get("dir"),
      day: get("day"),
      time: get("time"),
      remark: get("remark"),
      origin: get("origin"),
      route: get("route"),
      passenger: get("passenger"),
      nature: get("nature"),
      payment: get("payment"),
      price: get("price"),
    };
    if (rec.dir || rec.day || rec.time || rec.passenger) records.push(rec);
  }
  return { header, records };
}

/**
 * Parse the many time formats found in the official CSVs into minutes after
 * midnight:
 *   "6:10 a.m."  "1:15 p.m."  "12:30 a.m."  "12:00 noon"  "7 a.m."
 *   "10.40 am"   "12:30:00 a.m."  "7:00 p.m.."  "13:10 p.m." (24-hour hour with suffix)
 *   "上午7:00"   "下午12:45"
 * Returns null for non-times such as "按需求而定".
 */
export function parseTimeToMinutes(raw: string): number | null {
  let s = normalizeText(raw).toLowerCase().replace(/\u3002/g, ".");
  if (!s) return null;
  if (/noon/i.test(s)) {
    const m = s.match(/(\d{1,2})(?:[:.](\d{1,2}))?/);
    const h = m ? Number(m[1]) : 12;
    const min = m && m[2] ? Number(m[2]) : 0;
    return (h % 12 === 0 ? 12 : h) * 60 + min;
  }
  if (/midnight/.test(s)) return 0;
  let pm = false;
  if (/上午/.test(s)) {
    s = s.replace("上午", " am ");
  } else if (/下午/.test(s)) {
    s = s.replace("下午", " pm ");
    pm = true;
  } else if (/凌晨|早上|上午/.test(s)) {
    s = s.replace(/凌晨|早上|上午/, " am ");
  } else if (/晚上|傍晚|下午/.test(s)) {
    s = s.replace(/晚上|傍晚|下午/, " pm ");
    pm = true;
  }
  if (/\bp\.?\s*m\.?/i.test(s) || /pm/i.test(s)) pm = true;
  const isAm = /\ba\.?\s*m\.?/i.test(s) || /am/i.test(s);
  s = s.replace(/(?:a|p)\.?\s*m\.?\.*/gi, " ").trim();
  const m = s.match(/^(\d{1,2})(?:[:.](\d{1,2}))?(?:[:.](\d{1,2}))?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (!Number.isFinite(h) || !Number.isFinite(min) || min > 59) return null;
  // 24-hour styled values such as "13:10 p.m." or "00:30 a.m." (Sun Ferry CSV)
  if (h >= 13) {
    return (h % 24) * 60 + min;
  }
  if (h === 0) {
    return min;
  }
  if (pm && h < 12) h += 12;
  else if (isAm && h === 12) h = 0;
  else if (!pm && !isAm && h === 12) h = 12;
  return (h % 24) * 60 + min;
}

/** Format minutes-after-midnight as "HH:MM" (24-hour, no locale APIs). */
export function formatMinutes(m: number): string {
  const mm = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(mm / 60);
  const min = mm % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/** Parse "$24.10", "16.7", "免費", "不適用" into a number or null. */
export function parsePrice(raw: string): number | null {
  const s = normalizeText(raw);
  if (!s) return null;
  if (/免費|free/i.test(s)) return 0;
  if (/不適用|n\/a|不适用/i.test(s)) return null;
  const m = s.replace(/[$,，\s]/g, "").match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const value = Number(m[0]);
  return Number.isFinite(value) ? value : null;
}

const ALL_DAYS: DayClass[] = ["mon-fri", "sat", "sun-ph"];

/**
 * Turn a service-day label from the official CSV into the day classes it
 * operates on. Unknown / on-demand labels yield an empty array.
 */
export function classifyServiceDays(raw: string): DayClass[] {
  const s = compact(raw);
  if (!s) return [];
  if (/按需求|on.?demand/i.test(s)) return [];
  if (/每天|每日|所有日子|天天|daily|everyday/i.test(s)) return [...ALL_DAYS];
  // "星期六、星期日及公眾假期" / "星期六,日及公眾假期" (Sat + Sun + PH)
  if (/星期六[、,及和]?(?:星期)?日/.test(s) || /星期六[、,和]日/.test(s) || /星期六[,、]?日及/.test(s)) {
    return ["sat", "sun-ph"];
  }
  // "星期一至六" / "星期一至星期六" / "星期一 至 星期一至五"
  if (/星期一至(?:星期)?六/.test(s)) return ["mon-fri", "sat"];
  if (/星期一至(?:星期)?五|星期一至星期五/.test(s)) return ["mon-fri"];
  if (/星期六/.test(s)) return ["sat"];
  if (/星期日/.test(s)) return ["sun-ph"];
  if (/公眾假期/.test(s)) return ["sun-ph"];
  return [];
}

export function isSchoolOnlyLabel(raw: string): boolean {
  const s = compact(raw);
  return /學校假期|只限上課日|上課日/.test(s);
}

/** Normalise a direction label for comparison (remove quotes/spaces). */
export function normDir(raw: string): string {
  return compact(raw).replace(/[—–]/g, "-");
}
