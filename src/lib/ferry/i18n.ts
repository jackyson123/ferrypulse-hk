import type { DayClass, RegionKey } from "./types";

export type Lang = "zh" | "en";

export function pick(lang: Lang, zh: string, en: string): string {
  return lang === "zh" ? zh : en;
}

export const DAY_LABEL: Record<DayClass, { zh: string; en: string; shortZh: string; shortEn: string }> = {
  "mon-fri": { zh: "星期一至五", en: "Monday–Friday", shortZh: "平日", shortEn: "Mon–Fri" },
  sat: { zh: "星期六", en: "Saturday", shortZh: "星期六", shortEn: "Sat" },
  "sun-ph": { zh: "星期日及公眾假期", en: "Sundays & Public Holidays", shortZh: "假日", shortEn: "Sun & PH" },
};

export const REGION_LABEL: Record<RegionKey, { zh: string; en: string }> = {
  islands: { zh: "離島航線", en: "Outlying Islands" },
  harbour: { zh: "維港航線", en: "Harbour Crossings" },
  lantau: { zh: "大嶼山・新界西", en: "Lantau & West NT" },
  aberdeen: { zh: "香港仔・南丫島", en: "Aberdeen & Lamma" },
};

export const KIND_LABEL: Record<string, { zh: string; en: string; shortZh: string; shortEn: string }> = {
  fast: { zh: "快船", en: "Fast Ferry", shortZh: "快", shortEn: "F" },
  ordinary: { zh: "普通渡輪", en: "Ordinary Ferry", shortZh: "普", shortEn: "O" },
  unknown: { zh: "渡輪", en: "Ferry", shortZh: "渡", shortEn: "F" },
};

const FLAG_LABELS: Record<string, { zh: string; en: string }> = {
  "mon-fri-only": { zh: "只限星期一至五", en: "Mon–Fri only" },
  "sat-only": { zh: "只限星期六", en: "Saturdays only" },
  "sun-ph-only": { zh: "只限星期日及公眾假期", en: "Sun & PH only" },
  "weekend-only": { zh: "只限星期六、日及公眾假期", en: "Weekends & PH only" },
  "school-day": { zh: "只限上課日", en: "School days only" },
  "via-peng-chau": { zh: "經坪洲", en: "via Peng Chau" },
  "via-trappist": { zh: "經聖母神樂院", en: "via Trappist Monastery" },
  "evening-special": { zh: "夜班特別班次", en: "Evening special" },
  special: { zh: "特別班次", en: "Special sailing" },
  "on-demand": { zh: "需求浮動加開", en: "Subject to demand" },
  "terminates-tung-chung": { zh: "以東涌為終點", en: "Terminates at Tung Chung" },
  "db-north": { zh: "愉景灣北", en: "DB North" },
  "via-kwuntong": { zh: "經觀塘", en: "via Kwun Tong" },
  "ordinary-freight": { zh: "可載貨", en: "Freight allowed" },
  "fast-400": { zh: "400 客位高速船", en: "400-seat fast ferry" },
};

export function flagLabel(flag: string, lang: Lang): string | null {
  const item = FLAG_LABELS[flag];
  if (!item) return null;
  return pick(lang, item.zh, item.en);
}

/** Flags worth showing as chips in the timetable (hide technical/duplicated ones). */
export const VISIBLE_FLAGS = new Set([
  "mon-fri-only",
  "sat-only",
  "sun-ph-only",
  "weekend-only",
  "school-day",
  "via-peng-chau",
  "via-trappist",
  "evening-special",
  "special",
  "on-demand",
  "terminates-tung-chung",
  "db-north",
  "via-kwuntong",
]);

const WEEKDAY_ZH = ["日", "一", "二", "三", "四", "五", "六"];
const WEEKDAY_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function weekdayLabel(dow: number, lang: Lang): string {
  return lang === "zh" ? `星期${WEEKDAY_ZH[dow]}` : WEEKDAY_EN[dow];
}

export function formatHktDate(date: string, lang: Lang): string {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (lang === "zh") return `${y}年${m}月${d}日（星期${WEEKDAY_ZH[dow]}）`;
  return `${WEEKDAY_EN[dow]}, ${d} ${MONTH_EN[m - 1]} ${y}`;
}

export function formatHktDateShort(date: string, lang: Lang): string {
  const [, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(Number(date.slice(0, 4)), m - 1, d));
  const dow = dt.getUTCDay();
  if (lang === "zh") return `${m}月${d}日（${WEEKDAY_ZH[dow]}）`;
  return `${d} ${MONTH_EN[m - 1]} (${WEEKDAY_EN[dow]})`;
}

export function warningAdvice(level: string | undefined, lang: Lang): string | null {
  switch (level) {
    case "typhoon":
      return pick(lang, "熱帶氣旋警告生效：渡輪服務可能暫停或調整班次，出發前請向營運商確認。", "Tropical cyclone signal in force: ferry services may be suspended or reduced — check with the operator before travelling.");
    case "monsoon":
      return pick(lang, "強烈季候風信號生效：海面風浪較大，渡輪服務可能受影響。", "Strong Monsoon Signal in force: rough seas may affect ferry services.");
    case "thunderstorm":
      return pick(lang, "雷暴警告生效：戶外及海面活動請注意安全。", "Thunderstorm Warning in force: take care outdoors and at sea.");
    case "rainstorm":
      return pick(lang, "暴雨警告生效：渡輪服務或會受天氣影響。", "Rainstorm warning in force: ferry services may be affected.");
    default:
      return null;
  }
}
