import type { DayClass, FareClassKey, FerryKind, RegionKey, StopInfo } from "./types";
import { normDir } from "./parse";

export interface RemarkResult {
  kind?: FerryKind;
  /** Extra day-class restriction imposed by the remark code. */
  day?: DayClass[];
  nextDay?: boolean;
  flags?: string[];
}

export interface TimetableSourceDef {
  store: "sunferry" | "td";
  key: string;
  labelZh: string;
  labelEn: string;
  /** Map a CSV direction label (and origin stop when present) to canonical direction A/B. */
  dir: (dir: string, origin: string) => "a" | "b" | null;
  /** Interpret the official remark code for this route. */
  remark?: (raw: string) => RemarkResult;
  /** Next-day rule for operator CSVs that list 12:30 a.m. as the last row of the day. */
  nextDay?: (minutes: number, remark: string) => boolean;
  /** Vessel kind when the row has no remark code. */
  defaultKind?: FerryKind;
}

export interface RouteDef {
  id: string;
  zh: string;
  en: string;
  region: RegionKey;
  opZh: string;
  opEn: string;
  opShortZh: string;
  opShortEn: string;
  from: StopInfo;
  to: StopInfo;
  viaZh?: string;
  viaEn?: string;
  mapPts?: [number, number][];
  journeyZh: string;
  journeyEn: string;
  color: string;
  board: "dual" | "single";
  vesselZh?: string;
  vesselEn?: string;
  notesZh?: string;
  notesEn?: string;
  sources: TimetableSourceDef[];
  fareKey: string;
  fareClassOrder: FareClassKey[];
  fareClassLabels?: Partial<Record<FareClassKey, { zh: string; en: string }>>;
  fareOd?: (routeCell: string) => boolean;
  fareVariant?: (remark: string, payment: string) => { note: string; noteEn: string; pref: boolean } | null;
  tdTimetableKey: string;
  tdFareKey: string;
}

const S = (
  id: string,
  zh: string,
  en: string,
  pierZh: string,
  pierEn: string,
  lat: number,
  lng: number,
): StopInfo => ({ id, zh, en, pierZh, pierEn, lat, lng });

// ---------------------------------------------------------------------------
// Piers & stops (WGS84, approximate pier-head coordinates)
// ---------------------------------------------------------------------------
const CENTRAL_2 = S("central-2", "中環（2號碼頭）", "Central (Pier 2)", "中環 2 號碼頭（民光街）", "Central Pier No. 2, Man Kwong Street", 22.2852, 114.1596);
const CENTRAL_3 = S("central-3", "中環（3號碼頭）", "Central (Pier 3)", "中環 3 號碼頭（民光街）", "Central Pier No. 3, Man Kwong Street", 22.286, 114.1605);
const CENTRAL_4 = S("central-4", "中環（4號碼頭）", "Central (Pier 4)", "中環 4 號碼頭（民光街）", "Central Pier No. 4, Man Kwong Street", 22.2868, 114.1613);
const CENTRAL_5 = S("central-5", "中環（5號碼頭）", "Central (Pier 5)", "中環 5 號碼頭（民光街）", "Central Pier No. 5, Man Kwong Street", 22.2876, 114.1621);
const CENTRAL_6 = S("central-6", "中環（6號碼頭）", "Central (Pier 6)", "中環 6 號碼頭（民光街）", "Central Pier No. 6, Man Kwong Street", 22.2884, 114.1629);
const CENTRAL_8 = S("central-8", "中環（8號碼頭）", "Central (Pier 8)", "中環 8 號碼頭西面泊位（民光街）", "Central Pier No. 8 (Western Berth), Man Kwong Street", 22.2934, 114.1663);

const CHEUNG_CHAU = S("cheung-chau", "長洲", "Cheung Chau", "長洲渡輪碼頭（新興海旁街）", "Cheung Chau Ferry Pier, San Hing Praya Street", 22.2085, 114.0278);
const MUI_WO = S("mui-wo", "梅窩", "Mui Wo", "梅窩渡輪碼頭（梅窩碼頭路）", "Mui Wo Ferry Pier, Mui Wo Ferry Pier Road", 22.2655, 114.003);
const PENG_CHAU = S("peng-chau", "坪洲", "Peng Chau", "坪洲渡輪碼頭（露坪街）", "Peng Chau Ferry Pier, Lo Peng Street", 22.2853, 114.0366);
const YSW = S("yung-shue-wan", "榕樹灣", "Yung Shue Wan", "榕樹灣渡輪碼頭（南丫島）", "Yung Shue Wan Ferry Pier, Lamma Island", 22.226, 114.1118);
const SKW = S("sok-kwu-wan", "索罟灣", "Sok Kwu Wan", "索罟灣 2 號碼頭（南丫島）", "Sok Kwu Wan Pier No. 2, Lamma Island", 22.2053, 114.1318);
const CHI_MA_WAN = S("chi-ma-wan", "芝蔴灣", "Chi Ma Wan", "芝蔴灣碼頭（大嶼山）", "Chi Ma Wan Pier, Lantau Island", 22.233, 113.993);
const MO_TAT = S("mo-tat", "模達", "Mo Tat", "模達公眾碼頭（南丫島）", "Mo Tat Public Pier, Lamma Island", 22.2095, 114.1327);
const PAK_KOK = S("pak-kok", "北角村", "Pak Kok Tsuen", "北角村公眾登岸梯級（南丫島）", "Pak Kok Tsuen Public Landing Steps, Lamma Island", 22.2238, 114.1192);

const DISCOVERY_BAY = S("discovery-bay", "愉景灣", "Discovery Bay", "愉景灣渡輪碼頭（廣場徑）", "Discovery Bay Ferry Pier, Plaza Lane, Discovery Bay", 22.2914, 114.0182);
const DB_NORTH = S("discovery-bay-north", "愉景灣北", "Discovery Bay North", "愉景灣北浮台（大嶼山）", "Pontoon at Discovery Bay North, Lantau Island", 22.3011, 114.0168);
void DB_NORTH;
const TRAPPIST = S("trappist", "聖母神樂院", "Trappist Monastery", "大水坑碼頭（近聖母神樂院）", "Tai Shui Hang Pier near Trappist Monastery", 22.282, 114.0258);

const MA_WAN = S("ma-wan", "馬灣", "Ma Wan", "珀麗灣渡輪碼頭（珀麗路）", "Park Island Ferry Pier, Pak Lai Road, Ma Wan", 22.3582, 114.0706);
const TSUEN_WAN = S("tsuen-wan", "荃灣", "Tsuen Wan", "荃灣渡輪碼頭", "Tsuen Wan Ferry Pier", 22.3704, 114.1112);

const HUNG_HOM_SOUTH = S("hung-hom-south", "紅磡（南）", "Hung Hom (South)", "紅磡（南）渡輪碼頭", "Hung Hom (South) Ferry Pier", 22.2986, 114.1838);
const HUNG_HOM_NORTH = S("hung-hom-north", "紅磡（北）", "Hung Hom (North)", "紅磡（北）渡輪碼頭（華信街）", "Hung Hom (North) Ferry Pier, Wa Shun Street", 22.3009, 114.1887);
const NP_WEST = S("north-point-west", "北角（西）", "North Point (West)", "北角（西）渡輪碼頭（海旁道）", "North Point (West) Ferry Pier, Harbour Parade", 22.294, 114.2006);
const NP_EAST = S("north-point-east", "北角（東）", "North Point (East)", "北角（東）渡輪碼頭（海旁道）", "North Point (East) Ferry Pier, Harbour Parade", 22.2942, 114.2015);
const KOWLOON_CITY = S("kowloon-city", "九龍城", "Kowloon City", "九龍城渡輪碼頭（新碼頭街）", "Kowloon City Ferry Pier, San Ma Tau Street", 22.3175, 114.1899);
const KWUN_TONG = S("kwun-tong", "觀塘", "Kwun Tong", "觀塘渡輪碼頭（開源道）", "Kwun Tong Ferry Pier, Hoi Yuen Road", 22.3092, 114.2244);
const KWUN_TONG_PUBLIC = S("kwun-tong-public", "觀塘（公眾碼頭）", "Kwun Tong Public Pier", "觀塘公眾碼頭（基業街）", "Kwun Tong Public Pier, Kei Yip Street", 22.3088, 114.2252);
const KAI_TAK = S("kai-tak", "啟德", "Kai Tak", "啟德跑道公園碼頭（承豐道）", "Kai Tak Runway Park Pier, Shing Fung Road", 22.3046, 114.2136);
const SAI_WAN_HO = S("sai-wan-ho", "西灣河", "Sai Wan Ho", "西灣河渡輪碼頭（太康街）", "Sai Wan Ho Ferry Pier, Tai Hong Street", 22.285, 114.2223);
const SAM_KA_TSUEN = S("sam-ka-tsuen", "三家村", "Sam Ka Tsuen", "三家村渡輪碼頭（崇信街）", "Sam Ka Tsuen Ferry Pier, Shung Shun Street", 22.2893, 114.2378);

const TUEN_MUN = S("tuen-mun", "屯門", "Tuen Mun", "屯門渡輪碼頭（D 泊位，海濱花園外）", "Tuen Mun Ferry Pier (Berth D)", 22.3703, 113.9656);
const TUNG_CHUNG = S("tung-chung", "東涌", "Tung Chung", "東涌發展碼頭（東面泊位）", "Tung Chung Development Pier (Eastern berth)", 22.2898, 113.9425);
const SHA_LO_WAN = S("sha-lo-wan", "沙螺灣", "Sha Lo Wan", "沙螺灣碼頭（大嶼山）", "Sha Lo Wan Pier, Lantau Island", 22.297, 113.924);
const TAI_O = S("tai-o", "大澳", "Tai O", "大澳海濱長廊登岸梯級", "Tai O Promenade Landing Steps", 22.2532, 113.864);

const ABERDEEN = S("aberdeen", "香港仔", "Aberdeen", "香港仔海濱公園浮台", "Pontoon at Aberdeen Promenade", 22.2472, 114.1545);

const dd = (a: string, b: string) => (d: string) => {
  const n = normDir(d);
  if (n === a) return "a" as const;
  if (n === b) return "b" as const;
  return null;
};

/** 備註 "1.0" style values from the TD CSVs → "1". */
const code = (raw: string) => raw.trim().replace(/\.0+$/, "");

// ---------------------------------------------------------------------------
// Route catalogue (20 routes, all sourced from official data)
// ---------------------------------------------------------------------------
export const ROUTES: RouteDef[] = [
  {
    id: "central-cheungchau",
    zh: "中環 ↔ 長洲",
    en: "Central ↔ Cheung Chau",
    region: "islands",
    opZh: "新渡輪 Sun Ferry",
    opEn: "Sun Ferry",
    opShortZh: "新渡輪",
    opShortEn: "Sun Ferry",
    from: CENTRAL_5,
    to: CHEUNG_CHAU,
    journeyZh: "快船約 35–40 分鐘｜普通渡輪約 55–60 分鐘",
    journeyEn: "Fast ferry ~35–40 min · Ordinary ferry ~55–60 min",
    color: "#E0A84B",
    board: "dual",
    notesZh: "普通渡輪分普通客位及豪華客位；12:30 a.m. 屬翌日航班。假日來回票適用於星期日及公眾假期。",
    notesEn: "Ordinary ferry has ordinary and deluxe classes; the 12:30 a.m. sailing is on the next calendar day.",
    tdTimetableKey: "ferry_central_cc_timetable_chi.csv",
    tdFareKey: "ferry_central_cc_faretable_chi.csv",
    fareKey: "ferry_central_cc_faretable_chi.csv",
    fareClassOrder: ["ordinary", "deluxe", "fast"],
    fareClassLabels: {
      ordinary: { zh: "普通船・普通客位", en: "Ordinary ferry · Ordinary class" },
      deluxe: { zh: "普通船・豪華客位", en: "Ordinary ferry · Deluxe class" },
      fast: { zh: "高速船", en: "Fast ferry" },
    },
    sources: [
      {
        store: "sunferry",
        key: "SunFerry_central_cheungchau_timetable_cht.csv",
        labelZh: "新渡輪官方時間表",
        labelEn: "Sun Ferry official timetable",
        dir: dd("中環至長洲", "長洲至中環"),
        remark: (raw) => {
          const r = code(raw);
          if (r === "1") return { kind: "ordinary", flags: ["ordinary-freight"] };
          if (r === "2") return { kind: "fast", day: ["mon-fri"] };
          if (r === "3") return { kind: "ordinary", day: ["sat"], flags: ["ordinary-freight"] };
          if (r === "4") return { kind: "ordinary", day: ["mon-fri"], flags: ["ordinary-freight"] };
          return { kind: "fast" };
        },
        nextDay: (m) => m < 60,
      },
      {
        store: "td",
        key: "ferry_central_cc_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("中環至長洲", "長洲至中環"),
        remark: (raw) => {
          const r = code(raw);
          switch (r) {
            case "1":
              return { kind: "ordinary", flags: ["ordinary-freight"] };
            case "2":
              return { kind: "fast", day: ["mon-fri"] };
            case "3":
              return { kind: "ordinary", day: ["sat"], flags: ["ordinary-freight"] };
            case "4":
              return { kind: "ordinary", day: ["mon-fri"], flags: ["ordinary-freight"] };
            case "5":
              return { kind: "fast", day: ["mon-fri"], flags: ["fast-400"] };
            case "6":
              return { kind: "fast", nextDay: true };
            default:
              return { kind: "fast" };
          }
        },
      },
    ],
  },
  {
    id: "central-muiwo",
    zh: "中環 ↔ 梅窩",
    en: "Central ↔ Mui Wo",
    region: "islands",
    opZh: "新渡輪 Sun Ferry",
    opEn: "Sun Ferry",
    opShortZh: "新渡輪",
    opShortEn: "Sun Ferry",
    from: CENTRAL_6,
    to: MUI_WO,
    journeyZh: "約 35–40 分鐘（官方資料）",
    journeyEn: "About 35–40 min (official)",
    color: "#2C7DA0",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "新渡輪官方時間表未逐班標示普通／高速船；12:30 a.m. 屬翌日航班。",
    notesEn: "The official Sun Ferry timetable does not label ordinary vs fast per sailing; the 12:30 a.m. trip is on the next calendar day.",
    tdTimetableKey: "ferry_central_mw_timetable_chi.csv",
    tdFareKey: "ferry_central_mw_faretable_chi.csv",
    fareKey: "ferry_central_mw_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "sunferry",
        key: "SunFerry_central_muiwo_timetable_cht.csv",
        labelZh: "新渡輪官方時間表",
        labelEn: "Sun Ferry official timetable",
        dir: dd("中環至梅窩", "梅窩至中環"),
        remark: (raw) => (code(raw) ? { flags: ["special"] } : {}),
        nextDay: (m) => m < 60,
        defaultKind: "unknown",
      },
      {
        store: "td",
        key: "ferry_central_mw_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("中環至梅窩", "梅窩至中環"),
        remark: (raw) => {
          const r = code(raw);
          if (r === "1") return { nextDay: true };
          if (r === "2") return { kind: "fast", flags: ["fast-400"] };
          return { kind: "unknown" };
        },
      },
    ],
  },
  {
    id: "central-pengchau",
    zh: "中環 ↔ 坪洲",
    en: "Central ↔ Peng Chau",
    region: "islands",
    opZh: "港九小輪 HKKF",
    opEn: "Hong Kong & Kowloon Ferry",
    opShortZh: "港九小輪",
    opShortEn: "HKKF",
    from: CENTRAL_6,
    to: PENG_CHAU,
    journeyZh: "約 25–30 分鐘",
    journeyEn: "About 25–30 min",
    color: "#3E9C9C",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "另設坪洲 ↔ 喜靈洲特別班次；12:30 a.m. 屬翌日航班。",
    notesEn: "Special departures also run between Peng Chau and Hei Ling Chau; the 12:30 a.m. trip is on the next calendar day.",
    tdTimetableKey: "ferry_central_pc_timetable_chi.csv",
    tdFareKey: "ferry_central_pc_faretable_chi.csv",
    fareKey: "ferry_central_pc_faretable_chi.csv",
    fareClassOrder: ["flat"],
    fareOd: (r) => r.includes("中環") && r.includes("坪洲") && !r.includes("喜靈洲"),
    sources: [
      {
        store: "td",
        key: "ferry_central_pc_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: (d) => {
          const n = normDir(d);
          if (n.includes("喜靈洲") || n.includes("喜灵洲")) return null;
          if (n === "中環至坪洲") return "a";
          if (n === "坪洲至中環") return "b";
          return null;
        },
        remark: (raw) => (code(raw) === "1" ? { nextDay: true } : {}),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "central-ysw",
    zh: "中環 ↔ 榕樹灣",
    en: "Central ↔ Yung Shue Wan",
    region: "islands",
    opZh: "港九小輪 HKKF",
    opEn: "Hong Kong & Kowloon Ferry",
    opShortZh: "港九小輪",
    opShortEn: "HKKF",
    from: CENTRAL_4,
    to: YSW,
    journeyZh: "約 27 分鐘",
    journeyEn: "About 27 min",
    color: "#6BAA75",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "12:30 a.m. 屬翌日航班；2:30 a.m. 星期六班次只限星期六。",
    notesEn: "The 12:30 a.m. trip is on the next calendar day; the 2:30 a.m. trip runs on Saturdays only.",
    tdTimetableKey: "ferry_central_ysw_timetable_chi.csv",
    tdFareKey: "ferry_central_ysw_faretable_chi.csv",
    fareKey: "ferry_central_ysw_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "td",
        key: "ferry_central_ysw_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("中環至榕樹灣", "榕樹灣至中環"),
        remark: (raw) => {
          const r = code(raw);
          if (r === "1") return { day: ["sat"], flags: ["sat-only"] };
          if (r === "2") return { nextDay: true };
          return {};
        },
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "central-skw",
    zh: "中環 ↔ 索罟灣",
    en: "Central ↔ Sok Kwu Wan",
    region: "islands",
    opZh: "港九小輪 HKKF",
    opEn: "Hong Kong & Kowloon Ferry",
    opShortZh: "港九小輪",
    opShortEn: "HKKF",
    from: CENTRAL_4,
    to: SKW,
    journeyZh: "約 30–40 分鐘",
    journeyEn: "About 30–40 min",
    color: "#4D8F6E",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "標示「需求浮動」的班次只在乘客需求時加開（主要為星期日及公眾假期）。",
    notesEn: "Sailings flagged “subject to demand” are additional trips operated when passenger demand requires.",
    tdTimetableKey: "ferry_central_skw_timetable_chi.csv",
    tdFareKey: "ferry_central_skw_faretable_chi.csv",
    fareKey: "ferry_central_skw_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "td",
        key: "ferry_central_skw_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("中環至索罟灣", "索罟灣至中環"),
        remark: (raw) => (code(raw) === "1" ? { flags: ["on-demand"] } : {}),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "interislands",
    zh: "坪洲 ↔ 長洲（橫水渡）",
    en: "Peng Chau ↔ Cheung Chau (Inter-islands)",
    region: "islands",
    opZh: "新渡輪 Sun Ferry",
    opEn: "Sun Ferry",
    opShortZh: "新渡輪",
    opShortEn: "Sun Ferry",
    from: PENG_CHAU,
    to: CHEUNG_CHAU,
    viaZh: "經 梅窩・芝蔴灣",
    viaEn: "via Mui Wo & Chi Ma Wan",
    mapPts: [
      [PENG_CHAU.lat, PENG_CHAU.lng],
      [MUI_WO.lat, MUI_WO.lng],
      [CHI_MA_WAN.lat, CHI_MA_WAN.lng],
      [CHEUNG_CHAU.lat, CHEUNG_CHAU.lng],
    ],
    journeyZh: "坪洲 ↔ 長洲 約 49–55 分鐘",
    journeyEn: "Peng Chau ↔ Cheung Chau about 49–55 min",
    color: "#8E7CC3",
    board: "single",
    vesselZh: "橫水渡",
    vesselEn: "Inter-islands ferry",
    notesZh: "橫水渡沿途停梅窩、芝蔴灣；除總站外，梅窩及芝蔴灣亦設分段班次。橫水渡不設找續。",
    notesEn: "The inter-islands ferry calls at Mui Wo and Chi Ma Wan; separate short legs also run from Mui Wo and Chi Ma Wan.",
    tdTimetableKey: "ferry_pc_mw_cmw_cc_timetable_chi.csv",
    tdFareKey: "ferry_pc_mw_cmw_cc_faretable_chi.csv",
    fareKey: "ferry_pc_mw_cmw_cc_faretable_chi.csv",
    fareClassOrder: ["flat"],
    fareOd: (r) => r.includes("坪洲") && r.includes("梅窩"),
    sources: [
      {
        store: "sunferry",
        key: "SunFerry_interislands_timetable_cht.csv",
        labelZh: "新渡輪官方時間表",
        labelEn: "Sun Ferry official timetable",
        dir: (d) => {
          const n = normDir(d);
          if (n === "坪洲至梅窩") return "a";
          if (n === "長洲至芝蔴灣") return "b";
          return null;
        },
        remark: (raw) => (code(raw) ? { flags: ["special"] } : {}),
        defaultKind: "unknown",
      },
      {
        store: "td",
        key: "ferry_pc_mw_cmw_cc_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: (d) => {
          const n = normDir(d);
          if (n === "坪洲至梅窩") return "a";
          if (n === "長洲至芝蔴灣") return "b";
          return null;
        },
        remark: (raw) => {
          const r = code(raw);
          if (r === "1") return { flags: ["special"] };
          if (r === "2") return { day: ["mon-fri"], flags: ["special"] };
          if (r === "3") return { flags: ["special"] };
          return {};
        },
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "central-discoverybay",
    zh: "中環 ↔ 愉景灣",
    en: "Central ↔ Discovery Bay",
    region: "lantau",
    opZh: "愉景灣交通 DBTS",
    opEn: "Discovery Bay Transportation Services",
    opShortZh: "愉景灣渡輪",
    opShortEn: "DBTS",
    from: CENTRAL_3,
    to: DISCOVERY_BAY,
    journeyZh: "約 25 分鐘",
    journeyEn: "About 25 min",
    color: "#9B7B4F",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "部分班次以愉景灣北為總站（標示「愉景灣北」）。票價分現金、已登記八達通及非登記八達通。",
    notesEn: "Some sailings terminate at Discovery Bay North (marked “DB North”). Fares differ by cash / registered Octopus / non-registered Octopus.",
    tdTimetableKey: "ferry_central_db_timetable_chi.csv",
    tdFareKey: "ferry_central_db_faretable_chi.csv",
    fareKey: "ferry_central_db_faretable_chi.csv",
    fareClassOrder: ["flat"],
    fareVariant: (_remark, payment) => {
      if (payment.includes("現金")) return { note: "現金", noteEn: "Cash", pref: true };
      if (payment.includes("已登記八達通")) return { note: "已登記八達通", noteEn: "Registered Octopus", pref: false };
      if (payment.includes("非登記八達通")) return { note: "非登記八達通", noteEn: "Non-registered Octopus", pref: false };
      return null;
    },
    sources: [
      {
        store: "td",
        key: "ferry_central_db_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: (d) => {
          const n = normDir(d);
          if (n.startsWith("中環") && n.includes("愉景灣")) return "a";
          if (n.includes("至中環") && n.includes("愉景灣")) return "b";
          return null;
        },
        remark: (raw) => (code(raw) ? { flags: ["special"] } : {}),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "central-mawan",
    zh: "中環 ↔ 馬灣（珀麗灣）",
    en: "Central ↔ Ma Wan (Park Island)",
    region: "lantau",
    opZh: "珀麗灣客運",
    opEn: "Park Island Transport",
    opShortZh: "珀麗灣客運",
    opShortEn: "Park Island",
    from: CENTRAL_2,
    to: MA_WAN,
    journeyZh: "約 22 分鐘",
    journeyEn: "About 22 min",
    color: "#B0793C",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "票價分已登記住戶及非登記乘客；計算機預設用非登記票價。",
    notesEn: "Fares differ for registered residents vs non-registered passengers; the calculator uses the non-registered fare by default.",
    tdTimetableKey: "ferry_mawan_c_timetable_chi.csv",
    tdFareKey: "ferry_mawan_c_faretable_chi.csv",
    fareKey: "ferry_mawan_c_faretable_chi.csv",
    fareClassOrder: ["flat"],
    fareVariant: (remark) => {
      if (code(remark) === "1") return { note: "已登記住戶", noteEn: "Registered user", pref: false };
      if (code(remark) === "2") return { note: "非登記乘客", noteEn: "Non-registered", pref: true };
      return null;
    },
    sources: [
      {
        store: "td",
        key: "ferry_mawan_c_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("中環至馬灣", "馬灣至中環"),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "central-hunghom",
    zh: "中環 ↔ 紅磡",
    en: "Central ↔ Hung Hom",
    region: "harbour",
    opZh: "富裕小輪 Fortune Ferry",
    opEn: "Fortune Ferry",
    opShortZh: "富裕小輪",
    opShortEn: "Fortune Ferry",
    from: CENTRAL_8,
    to: HUNG_HOM_SOUTH,
    journeyZh: "約 16 分鐘",
    journeyEn: "About 16 min",
    color: "#C8584F",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "票價表只列成人、長者、殘疾人士及小童（3–11 歲）票價。",
    notesEn: "The official fare table lists adult, senior, disabled and child (3–11) fares only.",
    tdTimetableKey: "ferry_c_hh_timetable_chi.csv",
    tdFareKey: "ferry_c_hh_faretable_chi.csv",
    fareKey: "ferry_c_hh_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "td",
        key: "ferry_c_hh_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("中環至紅磡", "紅磡至中環"),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "northpoint-hunghom",
    zh: "北角 ↔ 紅磡",
    en: "North Point ↔ Hung Hom",
    region: "harbour",
    opZh: "新渡輪 Sun Ferry",
    opEn: "Sun Ferry",
    opShortZh: "新渡輪",
    opShortEn: "Sun Ferry",
    from: NP_WEST,
    to: HUNG_HOM_NORTH,
    journeyZh: "約 8 分鐘",
    journeyEn: "About 8 min",
    color: "#D0655C",
    board: "single",
    vesselZh: "普通渡輪",
    vesselEn: "Ordinary ferry",
    notesZh: "此航線只設普通渡輪；北角↔九龍城月票可通用。",
    notesEn: "Ordinary ferry only; the North Point ↔ Kowloon City monthly ticket is valid on both routes.",
    tdTimetableKey: "ferry_np_hh_timetable_chi.csv",
    tdFareKey: "ferry_np_hh_faretable_chi.csv",
    fareKey: "ferry_np_hh_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "sunferry",
        key: "SunFerry_northpoint_hunghom_timetable_cht.csv",
        labelZh: "新渡輪官方時間表",
        labelEn: "Sun Ferry official timetable",
        dir: dd("北角至紅磡", "紅磡至北角"),
        defaultKind: "ordinary",
      },
      {
        store: "td",
        key: "ferry_np_hh_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("北角至紅磡", "紅磡至北角"),
        remark: (raw) => (code(raw) === "1" ? { day: ["mon-fri"] } : {}),
        defaultKind: "ordinary",
      },
    ],
  },
  {
    id: "northpoint-kowlooncity",
    zh: "北角 ↔ 九龍城",
    en: "North Point ↔ Kowloon City",
    region: "harbour",
    opZh: "新渡輪 Sun Ferry",
    opEn: "Sun Ferry",
    opShortZh: "新渡輪",
    opShortEn: "Sun Ferry",
    from: NP_WEST,
    to: KOWLOON_CITY,
    journeyZh: "約 14 分鐘",
    journeyEn: "About 14 min",
    color: "#D87A6A",
    board: "single",
    vesselZh: "普通渡輪",
    vesselEn: "Ordinary ferry",
    notesZh: "此航線只設普通渡輪；北角↔九龍城月票可通用。",
    notesEn: "Ordinary ferry only; the North Point ↔ Kowloon City monthly ticket is valid on both routes.",
    tdTimetableKey: "ferry_np_klnc_timetable_chi.csv",
    tdFareKey: "ferry_np_klnc_faretable_chi.csv",
    fareKey: "ferry_np_klnc_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "sunferry",
        key: "SunFerry_northpoint_kowlooncity_timetable_cht.csv",
        labelZh: "新渡輪官方時間表",
        labelEn: "Sun Ferry official timetable",
        dir: dd("北角至九龍城", "九龍城至北角"),
        defaultKind: "ordinary",
      },
      {
        store: "td",
        key: "ferry_np_klnc_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("北角至九龍城", "九龍城至北角"),
        remark: (raw) => (code(raw) === "1" ? { day: ["mon-fri"] } : {}),
        defaultKind: "ordinary",
      },
    ],
  },
  {
    id: "northpoint-kwuntong-kaitak",
    zh: "北角 ↔ 觀塘 ↔ 啟德",
    en: "North Point ↔ Kwun Tong ↔ Kai Tak",
    region: "harbour",
    opZh: "富裕小輪 Fortune Ferry",
    opEn: "Fortune Ferry",
    opShortZh: "富裕小輪",
    opShortEn: "Fortune Ferry",
    from: NP_EAST,
    to: KAI_TAK,
    viaZh: "經 觀塘",
    viaEn: "via Kwun Tong",
    mapPts: [
      [NP_EAST.lat, NP_EAST.lng],
      [KWUN_TONG.lat, KWUN_TONG.lng],
      [KAI_TAK.lat, KAI_TAK.lng],
    ],
    journeyZh: "北角 ↔ 觀塘 約 12 分鐘｜北角 ↔ 啟德 約 24 分鐘",
    journeyEn: "North Point ↔ Kwun Tong ~12 min · North Point ↔ Kai Tak ~24 min",
    color: "#C26B8E",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "星期一至五只設北角 ↔ 觀塘班次；星期六、日及公眾假期延長至啟德（經觀塘）。",
    notesEn: "Mondays–Fridays: North Point ↔ Kwun Tong only. Saturdays, Sundays & public holidays: extended to Kai Tak via Kwun Tong.",
    tdTimetableKey: "ferry_np_ktak_timetable_chi.csv",
    tdFareKey: "ferry_np_ktak_faretable_chi.csv",
    fareKey: "ferry_np_ktak_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "td",
        key: "ferry_np_ktak_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: (d) => {
          const n = normDir(d);
          if (n.startsWith("北角")) return "a";
          if (n.startsWith("啟德")) return "b";
          return null;
        },
        remark: (raw) => (code(raw) ? { flags: ["special"] } : {}),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "saiwanho-kwuntong",
    zh: "西灣河 ↔ 觀塘",
    en: "Sai Wan Ho ↔ Kwun Tong",
    region: "harbour",
    opZh: "珊瑚海船務",
    opEn: "Coral Sea Ferry",
    opShortZh: "珊瑚海船務",
    opShortEn: "Coral Sea",
    from: SAI_WAN_HO,
    to: KWUN_TONG_PUBLIC,
    journeyZh: "約 15 分鐘",
    journeyEn: "About 15 min",
    color: "#5C8DBC",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    tdTimetableKey: "ferry_swh_kt_timetable_chi.csv",
    tdFareKey: "ferry_swh_kt_faretable_chi.csv",
    fareKey: "ferry_swh_kt_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "td",
        key: "ferry_swh_kt_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("西灣河至觀塘", "觀塘至西灣河"),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "saiwanho-samkatsuen",
    zh: "西灣河 ↔ 三家村",
    en: "Sai Wan Ho ↔ Sam Ka Tsuen",
    region: "harbour",
    opZh: "珊瑚海船務",
    opEn: "Coral Sea Ferry",
    opShortZh: "珊瑚海船務",
    opShortEn: "Coral Sea",
    from: SAI_WAN_HO,
    to: SAM_KA_TSUEN,
    journeyZh: "約 10 分鐘",
    journeyEn: "About 10 min",
    color: "#6C9BC7",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    tdTimetableKey: "ferry_swh_skt_timetable_chi.csv",
    tdFareKey: "ferry_swh_skt_faretable_chi.csv",
    fareKey: "ferry_swh_skt_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "td",
        key: "ferry_swh_skt_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("西灣河至三家村", "三家村至西灣河"),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "mawan-tsuenwan",
    zh: "馬灣（珀麗灣）↔ 荃灣",
    en: "Ma Wan (Park Island) ↔ Tsuen Wan",
    region: "lantau",
    opZh: "珀麗灣客運",
    opEn: "Park Island Transport",
    opShortZh: "珀麗灣客運",
    opShortEn: "Park Island",
    from: MA_WAN,
    to: TSUEN_WAN,
    journeyZh: "約 12 分鐘",
    journeyEn: "About 12 min",
    color: "#B07A3C",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "票價分已登記住戶及非登記乘客；計算機預設用非登記票價。",
    notesEn: "Fares differ for registered residents vs non-registered passengers; the calculator uses the non-registered fare by default.",
    tdTimetableKey: "ferry_mawan_tw_timetable_chi.csv",
    tdFareKey: "ferry_mawan_tw_faretable_chi.csv",
    fareKey: "ferry_mawan_tw_faretable_chi.csv",
    fareClassOrder: ["flat"],
    fareVariant: (remark) => {
      if (code(remark) === "1") return { note: "已登記住戶", noteEn: "Registered user", pref: false };
      if (code(remark) === "2") return { note: "非登記乘客", noteEn: "Non-registered", pref: true };
      return null;
    },
    sources: [
      {
        store: "td",
        key: "ferry_mawan_tw_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("馬灣至荃灣", "荃灣至馬灣"),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "aberdeen-sokkwuwan",
    zh: "香港仔 ↔ 索罟灣",
    en: "Aberdeen ↔ Sok Kwu Wan",
    region: "aberdeen",
    opZh: "全記渡",
    opEn: "Chuen Kee Ferry",
    opShortZh: "全記渡",
    opShortEn: "Chuen Kee",
    from: ABERDEEN,
    to: SKW,
    viaZh: "經 模達",
    viaEn: "via Mo Tat",
    mapPts: [
      [ABERDEEN.lat, ABERDEEN.lng],
      [MO_TAT.lat, MO_TAT.lng],
      [SKW.lat, SKW.lng],
    ],
    journeyZh: "約 35 分鐘",
    journeyEn: "About 35 min",
    color: "#4F8FA8",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "分星期一至五、星期六、星期日及公眾假期三種班次。",
    notesEn: "Separate timetables for Mon–Fri, Saturday, and Sundays & public holidays.",
    tdTimetableKey: "ferry_abd_skw_timetable_chi.csv",
    tdFareKey: "ferry_abd_skw_faretable_chi.csv",
    fareKey: "ferry_abd_skw_faretable_chi.csv",
    fareClassOrder: ["flat"],
    fareOd: (r) => r.includes("香港仔") && r.includes("索罟灣"),
    sources: [
      {
        store: "td",
        key: "ferry_abd_skw_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: dd("香港仔至索罟灣", "索罟灣至香港仔"),
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "aberdeen-ysw",
    zh: "香港仔 ↔ 榕樹灣",
    en: "Aberdeen ↔ Yung Shue Wan",
    region: "aberdeen",
    opZh: "翠華船務",
    opEn: "Tsui Wah Ferry",
    opShortZh: "翠華船務",
    opShortEn: "Tsui Wah",
    from: ABERDEEN,
    to: YSW,
    viaZh: "經 北角村",
    viaEn: "via Pak Kok Tsuen",
    mapPts: [
      [ABERDEEN.lat, ABERDEEN.lng],
      [PAK_KOK.lat, PAK_KOK.lng],
      [YSW.lat, YSW.lng],
    ],
    journeyZh: "約 35 分鐘",
    journeyEn: "About 35 min",
    color: "#5E9E8A",
    board: "single",
    vesselZh: "渡輪",
    vesselEn: "Ferry",
    notesZh: "途經北角村；班次表只列香港仔及榕樹灣開出時間。",
    notesEn: "Calls at Pak Kok Tsuen; this board lists departures from Aberdeen and Yung Shue Wan.",
    tdTimetableKey: "ferry_abd_ysw_timetable_chi.csv",
    tdFareKey: "ferry_abd_ysw_faretable_chi.csv",
    fareKey: "ferry_abd_ysw_faretable_chi.csv",
    fareClassOrder: ["flat"],
    fareOd: (r) => r.includes("香港仔") && r.includes("榕樹灣"),
    sources: [
      {
        store: "td",
        key: "ferry_abd_ysw_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: (d) => {
          const n = normDir(d);
          if (n === "香港仔至榕樹灣") return "a";
          if (n === "榕樹灣至香港仔") return "b";
          return null;
        },
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "tuenmun-taio",
    zh: "屯門 ↔ 東涌 ↔ 沙螺灣 ↔ 大澳",
    en: "Tuen Mun ↔ Tung Chung ↔ Sha Lo Wan ↔ Tai O",
    region: "lantau",
    opZh: "富裕小輪 Fortune Ferry",
    opEn: "Fortune Ferry",
    opShortZh: "富裕小輪",
    opShortEn: "Fortune Ferry",
    from: TUEN_MUN,
    to: TAI_O,
    viaZh: "經 東涌・沙螺灣",
    viaEn: "via Tung Chung & Sha Lo Wan",
    mapPts: [
      [TUEN_MUN.lat, TUEN_MUN.lng],
      [TUNG_CHUNG.lat, TUNG_CHUNG.lng],
      [SHA_LO_WAN.lat, SHA_LO_WAN.lng],
      [TAI_O.lat, TAI_O.lng],
    ],
    journeyZh: "高速船約 70 分鐘｜普通渡輪約 98 分鐘",
    journeyEn: "Fast ferry ~70 min · Ordinary ferry ~98 min",
    color: "#A26B4F",
    board: "dual",
    notesZh: "另有東涌及沙螺灣上落的短途班次；標示「停東涌」的班次以東涌為終點。票價按屯門 ↔ 大澳計算。",
    notesEn: "Short legs also depart from Tung Chung and Sha Lo Wan. Fares shown are Tuen Mun ↔ Tai O.",
    tdTimetableKey: "ferry_tm_tc_slw_to_timetable_chi.csv",
    tdFareKey: "ferry_tm_tc_slw_to_faretable_chi.csv",
    fareKey: "ferry_tm_tc_slw_to_faretable_chi.csv",
    fareClassOrder: ["fast", "ordinary"],
    fareClassLabels: {
      fast: { zh: "高速船", en: "Fast ferry" },
      ordinary: { zh: "普通船", en: "Ordinary ferry" },
    },
    fareOd: (r) => r.includes("屯門") && r.includes("大澳"),
    sources: [
      {
        store: "td",
        key: "ferry_tm_tc_slw_to_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: (_d, origin) => {
          const o = normDir(origin);
          if (o === "屯門") return "a";
          if (o === "大澳") return "b";
          return null;
        },
        remark: (raw) => {
          const r = code(raw);
          const flags: string[] = [];
          if (r.includes("1")) flags.push("terminates-tung-chung");
          const ordinary = r.includes("2");
          return { kind: ordinary ? "ordinary" : "fast", flags };
        },
      },
    ],
  },
  {
    id: "discoverybay-muiwo",
    zh: "愉景灣 ↔ 梅窩",
    en: "Discovery Bay ↔ Mui Wo",
    region: "lantau",
    opZh: "坪洲街渡",
    opEn: "Peng Chau Kaito",
    opShortZh: "坪洲街渡",
    opShortEn: "Peng Chau Kaito",
    from: DISCOVERY_BAY,
    to: MUI_WO,
    viaZh: "部分班次經 坪洲",
    viaEn: "some trips via Peng Chau",
    mapPts: [
      [DISCOVERY_BAY.lat, DISCOVERY_BAY.lng],
      [PENG_CHAU.lat, PENG_CHAU.lng],
      [MUI_WO.lat, MUI_WO.lng],
    ],
    journeyZh: "約 25 分鐘",
    journeyEn: "About 25 min",
    color: "#8C7AA6",
    board: "single",
    vesselZh: "街渡",
    vesselEn: "Kaito ferry",
    notesZh: "星期一至五班次只限上課日行走，並經坪洲；星期六及假日班次分開標示。",
    notesEn: "Mon–Fri trips run on school days only and call at Peng Chau; Saturday and holiday trips are marked separately.",
    tdTimetableKey: "ferry_db_mw_timetable_chi.csv",
    tdFareKey: "ferry_db_mw_faretable_chi.csv",
    fareKey: "ferry_db_mw_faretable_chi.csv",
    fareClassOrder: ["flat"],
    fareOd: (r) => r.includes("愉景灣") && r.includes("梅窩"),
    sources: [
      {
        store: "td",
        key: "ferry_db_mw_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: (d) => {
          const n = normDir(d);
          if (n.startsWith("愉景灣") && n.includes("梅窩")) return "a";
          if (n.startsWith("梅窩") && n.includes("愉景灣")) return "b";
          return null;
        },
        remark: (raw) => {
          const r = code(raw);
          if (r === "1") return { day: ["sat"], flags: ["sat-only"] };
          if (r === "2") return { day: ["sun-ph"], flags: ["sun-ph-only"] };
          return {};
        },
        defaultKind: "unknown",
      },
    ],
  },
  {
    id: "discoverybay-pengchau",
    zh: "坪洲 ↔ 愉景灣",
    en: "Peng Chau ↔ Discovery Bay",
    region: "lantau",
    opZh: "翠華船務",
    opEn: "Tsui Wah Ferry",
    opShortZh: "翠華船務",
    opShortEn: "Tsui Wah",
    from: PENG_CHAU,
    to: DISCOVERY_BAY,
    viaZh: "部分班次經 聖母神樂院",
    viaEn: "some trips via Trappist Monastery",
    mapPts: [
      [PENG_CHAU.lat, PENG_CHAU.lng],
      [TRAPPIST.lat, TRAPPIST.lng],
      [DISCOVERY_BAY.lat, DISCOVERY_BAY.lng],
    ],
    journeyZh: "坪洲 ↔ 愉景灣 約 10 分鐘（經聖母神樂院約 15 分鐘）",
    journeyEn: "Peng Chau ↔ Discovery Bay ~10 min (via Trappist Monastery ~15 min)",
    color: "#7E8FB5",
    board: "single",
    vesselZh: "街渡",
    vesselEn: "Kaito ferry",
    notesZh: "「經神樂院」班次停聖母神樂院；另有深夜特別班次（$45）。",
    notesEn: "Trips marked “via Trappist” call at the Trappist Monastery; a late-night special sailing ($45) also operates.",
    tdTimetableKey: "ferry_db_pc_tm_timetable_chi.csv",
    tdFareKey: "ferry_db_pc_tm_faretable_chi.csv",
    fareKey: "ferry_db_pc_tm_faretable_chi.csv",
    fareClassOrder: ["flat"],
    sources: [
      {
        store: "td",
        key: "ferry_db_pc_tm_timetable_chi.csv",
        labelZh: "運輸署時間表",
        labelEn: "Transport Department timetable",
        dir: (d) => {
          const n = normDir(d);
          if (n === "坪洲至愉景灣") return "a";
          if (n === "愉景灣至坪洲") return "b";
          return null;
        },
        remark: (raw) => {
          const r = code(raw);
          const flags: string[] = [];
          let day: DayClass[] | undefined;
          if (r.includes("1")) flags.push("via-trappist");
          if (r.includes("2")) day = ["sat"];
          if (r.includes("3")) flags.push("evening-special");
          return { day, flags };
        },
        defaultKind: "unknown",
      },
    ],
  },
];

export const ROUTE_BY_ID: Record<string, RouteDef> = Object.fromEntries(ROUTES.map((r) => [r.id, r]));

export const REGION_ORDER: RegionKey[] = ["islands", "harbour", "lantau", "aberdeen"];
