"use client";

import type { FerryDataset } from "@/lib/ferry/types";
import { hktParts } from "@/lib/ferry/schedule";
import { pick, type Lang } from "@/lib/ferry/i18n";

interface FooterProps {
  dataset: FerryDataset;
  lang: Lang;
  nowMs: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function hktStamp(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  const t = hktParts(ms);
  return `${t.year}-${pad2(t.month)}-${pad2(t.day)} ${pad2(t.hour)}:${pad2(t.minute)} HKT`;
}

const SOURCE_LABEL: Record<string, { zh: string; en: string }> = {
  td: { zh: "運輸署 持牌渡輪時間表及收費表", en: "Transport Department — Licensed ferry timetables & fares" },
  sunferry: { zh: "新渡輪官方時間表", en: "Sun Ferry official timetables" },
  holidays: { zh: "1823 香港公眾假期", en: "1823 Hong Kong public holidays" },
  hko: { zh: "香港天文台生效警告", en: "Hong Kong Observatory active warnings" },
};

const MODE_LABEL: Record<string, { zh: string; en: string; cls: string }> = {
  live: { zh: "即時", en: "live", cls: "border-emerald-400/50 bg-emerald-400/10 text-emerald-200" },
  mixed: { zh: "即時＋快照", en: "live + snapshot", cls: "border-amber-400/50 bg-amber-400/10 text-amber-200" },
  cache: { zh: "快取", en: "cache", cls: "border-sky-400/50 bg-sky-400/10 text-sky-200" },
  snapshot: { zh: "內建快照", en: "bundled snapshot", cls: "border-slate-400/40 bg-white/[0.06] text-slate-200" },
};

export default function Footer({ dataset, lang, nowMs }: FooterProps) {
  const t = hktParts(nowMs);
  const updated = `${t.year}-${pad2(t.month)}-${pad2(t.day)} ${pad2(t.hour)}:${pad2(t.minute)} HKT`;
  return (
    <footer className="mt-8 rounded-3xl border border-white/10 bg-navy-900/50 p-4 text-slate-300 sm:p-6" data-testid="footer">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 className="text-[13px] font-extrabold uppercase tracking-[0.16em] text-brass-300">
            {pick(lang, "官方數據來源", "Official data sources")}
          </h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-slate-400">
            {pick(
              lang,
              "所有班次同票價都係直接解析官方開放數據 CSV（繁體中文），冇人手輸入；上游連唔到時自動退回內建官方快照。",
              "Every timetable and fare is parsed directly from official open-data CSVs (Traditional Chinese) — nothing hand-entered. If an upstream endpoint fails, the app falls back to a bundled official snapshot.",
            )}
          </p>
          <ul className="mt-3 space-y-2">
            {dataset.sources.map((s) => {
              const label = SOURCE_LABEL[s.store] ?? { zh: s.store, en: s.store };
              const mode = MODE_LABEL[s.source] ?? MODE_LABEL.snapshot;
              return (
                <li key={s.store} className="flex flex-wrap items-center gap-2 text-[12px]">
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-cream underline-offset-2 hover:underline"
                  >
                    {pick(lang, label.zh, label.en)} ↗
                  </a>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${mode.cls}`}>
                    {pick(lang, mode.zh, mode.en)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="lg:col-span-4">
          <h2 className="text-[13px] font-extrabold uppercase tracking-[0.16em] text-brass-300">
            {pick(lang, "更新同備註", "Freshness & notes")}
          </h2>
          <ul className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-slate-400">
            <li>
              {pick(lang, "今次載入：", "This load: ")}
              <span className="font-semibold text-slate-200">{updated}</span>
            </li>
            <li>
              {pick(lang, "內建快照捕獲時間：", "Bundled snapshot captured: ")}
              <span className="font-semibold text-slate-200">{hktStamp(dataset.tdCapturedAt)}</span>
            </li>
            {dataset.region && (
              <li>
                {pick(lang, "伺服器區域：", "Server region: ")}
                <span className="font-mono text-slate-200">{dataset.region}</span>
              </li>
            )}
            <li>
              {pick(
                lang,
                "富裕小輪 ETA JSON（data.gov.hk ff-fortune-schedule2）嘅端點現時回 404，未能使用；本程式改用運輸署官方時間表計算。",
                "The Fortune Ferry ETA JSON endpoint (data.gov.hk ff-fortune-schedule2) currently returns 404 and is unusable, so this app uses the official Transport Department timetable instead.",
              )}
            </li>
            <li>
              {pick(
                lang,
                "颱風／暴雨期間渡輪服務隨時暫停；班次同票價以碼頭及營運商最新公佈為準。",
                "Ferry services may be suspended during typhoons or rainstorms; pier notices and operator announcements prevail over this timetable.",
              )}
            </li>
          </ul>
        </div>

        <div className="lg:col-span-3">
          <h2 className="text-[13px] font-extrabold uppercase tracking-[0.16em] text-brass-300">
            {pick(lang, "關於", "About")}
          </h2>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-400">
            {pick(
              lang,
              "FerryPulse HK《香港離島・渡輪實況通》— 20 條香港持牌渡輪航線嘅登船板、路線圖同船費實算。",
              "FerryPulse HK — a departure board, route map and fare calculator for 20 licensed Hong Kong ferry routes.",
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href="https://github.com/jackyson123/ferrypulse-hk"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-brass-500/40 px-3 py-1.5 text-[11px] font-bold text-brass-200 transition hover:bg-brass-500/15"
            >
              GitHub ↗
            </a>
            <a
              href="https://data.gov.hk/en-data/dataset/hk-td-wcms_8-ferry-services-tt-ft"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-bold text-slate-200 transition hover:bg-white/10"
            >
              data.gov.hk ↗
            </a>
            <a
              href="https://jackyson.great-site.net/"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-bold text-slate-200 transition hover:bg-white/10"
            >
              {pick(lang, "奇神小工具 ↗", "Jacky's Tools ↗")}
            </a>
          </div>
        </div>
      </div>
      <div className="mt-4 border-t border-white/10 pt-3 text-[11px] text-slate-500">
        © 2026 FerryPulse HK · MIT License ·{" "}
        {pick(lang, "非官方項目，與運輸署及各渡輪營運商無關。", "Unofficial project, not affiliated with the Transport Department or any ferry operator.")}
      </div>
    </footer>
  );
}
