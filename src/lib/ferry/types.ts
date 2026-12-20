/**
 * Shared types for FerryPulse HK.
 *
 * The same compact structures are produced on the server (from the official
 * Transport Department CSVs + Sun Ferry timetable CSVs) and consumed by the
 * client timetable / fare engines.
 */

/** Service-day classes used by Hong Kong licensed ferry timetables. */
export type DayClass = "mon-fri" | "sat" | "sun-ph";

export type FerryKind = "fast" | "ordinary" | "unknown";

export type FareClassKey = "flat" | "ordinary" | "deluxe" | "fast";

export type PassengerKey = "adult" | "child" | "senior" | "disabled";

/** One scheduled sailing inside a route's timetable for one direction + day class. */
export interface Sailing {
  /** Minutes after midnight as printed on the official timetable (0..1439). */
  m: number;
  /** Vessel kind. Routes without vessel-type data in the official source use "unknown". */
  k: FerryKind;
  /** Printed time belongs to the next calendar day (e.g. 12:30 a.m.). */
  nd?: boolean;
  /** Short remark flags resolved from the official remark codes. */
  fl?: string[];
  /** Raw remark code from the official CSV (for transparency). */
  rm?: string;
}

export interface StopInfo {
  id: string;
  zh: string;
  en: string;
  /** Boarding pier detail, e.g. 「中環 5 號碼頭（民光街）」 */
  pierZh: string;
  pierEn: string;
  lat: number;
  lng: number;
}

export type RegionKey = "islands" | "harbour" | "lantau" | "aberdeen";

export interface FareEntry {
  p: PassengerKey;
  /** Applicable day classes. */
  dc: DayClass[];
  cls: FareClassKey;
  trip: "single" | "round";
  amount: number | null;
  /** Variant label (e.g. 現金 / 非登記 / 已登記八達通) when the official table splits one fare. */
  note?: string;
  noteEn?: string;
  /** True for the variant the calculator uses by default. */
  pref?: boolean;
}

export interface FareClassOption {
  key: FareClassKey;
  zh: string;
  en: string;
}

export interface RouteSourceInfo {
  timetableKey: string;
  timetableUrl: string;
  timetableStore: "td" | "sunferry";
  fareKey: string;
  fareUrl: string;
  /** Sun Ferry cross-check file (when applicable). */
  checkKey?: string;
}

export interface ClientRoute {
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
  journeyZh: string;
  journeyEn: string;
  color: string;
  /** "dual" = separate fast & ordinary columns on the departure board. */
  board: "dual" | "single";
  /** Label for the single vessel type when board === "single". */
  vesselZh?: string;
  vesselEn?: string;
  notesZh?: string;
  notesEn?: string;
  /** Optional intermediate waypoints for the map polyline (from → … → to). */
  mapPts?: [number, number][];
  /** Timetables indexed [dayClass][direction] where direction 0 = from→to, 1 = to→from. */
  t: Record<DayClass, [Sailing[], Sailing[]]>;
  fares: FareEntry[];
  fareClasses: FareClassOption[];
  source: RouteSourceInfo;
  /** True when the Sun Ferry official CSV was cross-checked against TD for this route. */
  checkedSunFerry?: boolean;
}

export interface DataSourceStatus {
  store: "td" | "sunferry" | "holidays" | "hko";
  zh: string;
  en: string;
  url: string;
  source: "live" | "cache" | "snapshot" | "mixed";
  fetchedAt: string;
  ok: boolean;
}

export interface HolidayInfo {
  date: string; // YYYY-MM-DD (HKT)
  name: string;
}

export interface HkoWarning {
  code: string;
  name: string;
  actionCode?: string;
  issueTime?: string;
  updateTime?: string;
  type?: string;
  tc?: string;
  en?: string;
  level?: "monsoon" | "typhoon" | "thunderstorm" | "rainstorm" | "cold" | "hot" | "fire" | "other";
}

export interface FerryDataset {
  generatedAt: string;
  nowMs: number;
  timezone: "Asia/Hong_Kong";
  routes: ClientRoute[];
  holidays: HolidayInfo[];
  holidaySource: "live" | "snapshot";
  warnings: HkoWarning[];
  warningSource: "live" | "snapshot";
  sources: DataSourceStatus[];
  tdCapturedAt: string;
  sunFerryCapturedAt: string;
  region: string | null;
}
