"use client";

import { useMemo, useState } from "react";
import type { ClientRoute, DayClass, FareClassKey, FareEntry, PassengerKey } from "@/lib/ferry/types";
import { computeGroupFare, joyYouFare, roundFares, singleFares, type GroupCounts, type GroupKey } from "@/lib/ferry/fare";

import { DAY_LABEL, pick, type Lang } from "@/lib/ferry/i18n";

interface FareCalculatorProps {
  route: ClientRoute;
  dayClass: DayClass;
  lang: Lang;
}

const PASSENGERS: Array<{ key: GroupKey; zh: string; en: string; subZh: string; subEn: string }> = [
  { key: "adult", zh: "成人", en: "Adult", subZh: "12 歲或以上", subEn: "12+" },
  { key: "child", zh: "小童", en: "Child", subZh: "3–11 歲", subEn: "3–11" },
  { key: "senior", zh: "長者", en: "Senior", subZh: "65 歲或以上", subEn: "65+" },
  { key: "joyyou", zh: "樂悠咭", en: "JoyYou", subZh: "60–64 歲（兩蚊兩折）", subEn: "60–64 ($2 / 20%)" },
];

const TABLE_PASSENGERS: Array<{ key: PassengerKey; zh: string; en: string }> = [
  { key: "adult", zh: "成人", en: "Adult" },
  { key: "child", zh: "小童", en: "Child" },
  { key: "senior", zh: "長者 65+", en: "Senior 65+" },
  { key: "disabled", zh: "殘疾人士", en: "Disabled" },
];

function money(n: number | null): string {
  if (n === null) return "—";
  return `$${n.toFixed(2).replace(/\.00$/, n % 1 === 0 ? ".0" : "")}`;
}

function moneyExact(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return `$${rounded % 1 === 0 ? rounded.toFixed(1) : rounded.toFixed(2)}`;
}

function variantLabel(e: FareEntry, lang: Lang): string | null {
  if (!e.note) return null;
  return pick(lang, e.note, e.noteEn ?? e.note);
}

export default function FareCalculator({ route, dayClass, lang }: FareCalculatorProps) {
  const [counts, setCounts] = useState<GroupCounts>({ adult: 1, child: 0, senior: 0, joyyou: 0 });
  const [cls, setCls] = useState<FareClassKey>(route.fareClasses[0]?.key ?? "flat");
  const [trip, setTrip] = useState<"single" | "round">("single");

  const result = useMemo(
    () => computeGroupFare(route, dayClass, cls, counts, trip),
    [route, dayClass, cls, counts, trip],
  );

  const adultSingle = singleFares(route, dayClass, cls, "adult")[0]?.amount ?? null;
  const joyQuote = joyYouFare(adultSingle, cls);
  const totalPassengers = counts.adult + counts.child + counts.senior + counts.joyyou;
  const dayLabel = pick(lang, DAY_LABEL[dayClass].zh, DAY_LABEL[dayClass].en);

  const change = (key: GroupKey, delta: number) =>
    setCounts((c) => ({ ...c, [key]: Math.max(0, Math.min(20, c[key] + delta)) }));

  return (
    <section className="surface-card min-w-0 rounded-3xl p-4 sm:p-5" data-testid="fare-calculator">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[17px] font-extrabold tracking-tight text-navy-900">
            {pick(lang, "團體船費計算機", "Group Fare Calculator")}
          </h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            {pick(lang, "按運輸署官方票價表即時實算 · 成人／小童／長者／樂悠咭 · 單程或來回", "Calculated live from the official Transport Department fare table · Adult / Child / Senior / JoyYou · one-way or return")}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-navy-900/15 bg-navy-900/[0.05] px-2.5 py-1 text-[11px] font-bold text-navy-800">
          {dayLabel}
        </span>
      </div>

      {/* Vessel class selector */}
      {route.fareClasses.length > 1 && (
        <div className="mt-4">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
            {pick(lang, "船種／客位", "Ferry class")}
          </p>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={pick(lang, "船種", "Ferry class")}>
            {route.fareClasses.map((fc) => {
              const active = fc.key === cls;
              return (
                <button
                  key={fc.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`fare-class-${fc.key}`}
                  onClick={() => setCls(fc.key)}
                  className={`pill-tab ${
                    active
                      ? "border-navy-900 bg-navy-900 text-cream shadow-card"
                      : "border-slate-300 bg-white text-slate-600 hover:border-navy-700 hover:text-navy-900"
                  }`}
                >
                  {pick(lang, fc.zh, fc.en)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Passenger steppers */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PASSENGERS.map((p) => {
          const count = counts[p.key];
          return (
            <div
              key={p.key}
              className={`rounded-xl border px-2.5 py-2 transition ${
                count > 0 ? "border-brass-600/60 bg-brass-200/25" : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-[13px] font-bold text-navy-900">{pick(lang, p.zh, p.en)}</span>
                <span className="text-[10px] leading-none text-slate-500">{pick(lang, p.subZh, p.subEn)}</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-1">
                <button
                  type="button"
                  className="stepper-btn"
                  data-testid={`fare-minus-${p.key}`}
                  aria-label={pick(lang, `減少${p.zh}`, `Decrease ${p.en}`)}
                  disabled={count <= 0}
                  onClick={() => change(p.key, -1)}
                >
                  −
                </button>
                <span
                  className="tabular font-mono text-lg font-bold text-navy-900"
                  data-testid={`fare-count-${p.key}`}
                >
                  {count}
                </span>
                <button
                  type="button"
                  className="stepper-btn"
                  data-testid={`fare-plus-${p.key}`}
                  aria-label={pick(lang, `增加${p.zh}`, `Increase ${p.en}`)}
                  disabled={count >= 20}
                  onClick={() => change(p.key, 1)}
                >
                  +
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Trip toggle */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
          {pick(lang, "行程", "Trip")}
        </span>
        <div className="inline-flex rounded-full border border-slate-300 bg-white p-0.5" role="group">
          <button
            type="button"
            data-testid="fare-trip-single"
            aria-pressed={trip === "single"}
            onClick={() => setTrip("single")}
            className={`rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
              trip === "single" ? "bg-navy-900 text-cream" : "text-slate-600 hover:text-navy-900"
            }`}
          >
            {pick(lang, "單程", "One-way")}
          </button>
          <button
            type="button"
            data-testid="fare-trip-round"
            aria-pressed={trip === "round"}
            onClick={() => setTrip("round")}
            className={`rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
              trip === "round" ? "bg-navy-900 text-cream" : "text-slate-600 hover:text-navy-900"
            }`}
          >
            {pick(lang, "來回", "Return")}
          </button>
        </div>
        {trip === "round" && (
          <span className="text-[11px] text-slate-500">
            {pick(lang, "有官方即日／假日來回票時自動採用（較平者）", "Official day-return fare applied automatically when cheaper")}
          </span>
        )}
      </div>

      {/* Result panel */}
      <div className="mt-4 rounded-2xl bg-gradient-to-br from-navy-900 to-navy-950 p-4 text-cream shadow-board sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brass-400">
              {pick(lang, trip === "single" ? "單程總船費" : "來回總船費", trip === "single" ? "ONE-WAY TOTAL" : "RETURN TOTAL")}
              {" · "}
              {totalPassengers} {pick(lang, "人", totalPassengers === 1 ? "passenger" : "passengers")}
            </p>
            <div className="mt-1 flex items-baseline gap-1.5" data-testid="fare-total">
              <span className="text-[13px] font-bold text-brass-300">HK$</span>
              <span className="tabular font-mono text-4xl font-extrabold leading-none text-cream sm:text-5xl">
                {result.total === null ? "—" : result.total.toFixed(2)}
              </span>
            </div>
          </div>
          <div className="text-right text-[11px] leading-relaxed text-slate-300">
            <div>{pick(lang, "班次表：", "Timetable: ")}{dayLabel}</div>
            <div>
              {pick(lang, "客位：", "Class: ")}
              {pick(
                lang,
                route.fareClasses.find((c) => c.key === cls)?.zh ?? "單一票價",
                route.fareClasses.find((c) => c.key === cls)?.en ?? "Single fare",
              )}
            </div>
          </div>
        </div>

        <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
          {result.lines.length === 0 && (
            <p className="text-[12px] text-slate-300">
              {pick(lang, "請用 + 號加入乘客。", "Use + to add passengers.")}
            </p>
          )}
          {result.lines.map((line) => {
            const meta = PASSENGERS.find((p) => p.key === line.key)!;
            return (
              <div key={line.key} className="flex items-center justify-between gap-2 text-[13px]">
                <span className="flex items-center gap-2 text-slate-200">
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-white/10 px-1 font-mono text-[11px] font-bold text-cream">
                    ×{line.count}
                  </span>
                  {pick(lang, meta.zh, meta.en)}
                  {line.roundApplied && (
                    <span className="rounded bg-brass-500/20 px-1.5 py-0.5 text-[9px] font-bold text-brass-300">
                      {pick(lang, "來回票", "day return")}
                    </span>
                  )}
                  {line.missing && (
                    <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[9px] font-bold text-rose-200">
                      {pick(lang, "票價表未列", "not listed")}
                    </span>
                  )}
                </span>
                <span className="tabular font-mono text-[13px] text-cream">
                  {line.missing
                    ? pick(lang, "—", "—")
                    : `${moneyExact(line.unit ?? 0)} × ${line.count} = ${moneyExact(line.total ?? 0)}`}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-3 space-y-1 text-[11.5px] leading-relaxed text-slate-300">
          {trip === "round" && result.roundSaving > 0 && (
            <p className="font-semibold text-emerald-300">
              {pick(
                lang,
                `已套用官方來回票，比買兩程單程平咗 $${result.roundSaving.toFixed(1)}。`,
                `Official return ticket applied — saves $${result.roundSaving.toFixed(1)} vs two single fares.`,
              )}
            </p>
          )}
          {result.anyMissing && (
            <p className="text-amber-300">
              {pick(
                lang,
                "官方票價表未列部分乘客類別嘅票價，該項未能計算（唔會自行估算）。",
                "The official fare table does not list a fare for some passenger types, so those lines are left uncalculated rather than estimated.",
              )}
            </p>
          )}
          {counts.joyyou > 0 && (
            <p>
              {pick(
                lang,
                `樂悠咭（60–64 歲）按政府「兩蚊兩折」計：成人票價 $10 或以下收 $2，高於 $10 收成人價 20%（四捨五入至 $0.1）；唔適用於豪華客位${
                  joyQuote === null ? "（此客位不適用）" : `（此客位成人單程 ${money(adultSingle)} → 樂悠咭 ${money(joyQuote)}）`
                }。`,
                `JoyYou (60–64) follows the Government “$2 / 20%” scheme: $2 when the adult fare is ≤ $10, otherwise 20% of the adult fare (rounded to $0.1); not applicable to deluxe class${
                  joyQuote === null ? " (not applicable to this class)" : ` (adult single ${money(adultSingle)} → JoyYou ${money(joyQuote)})`
                }.`,
              )}
            </p>
          )}
          <p className="text-slate-400">
            {pick(
              lang,
              "3 歲以下小童由成人陪同一般不另收費（以官方票價表為準）。以上只計船費，未計其他費用；實際以營運商碼頭公佈為準。",
              "Children under 3 accompanied by an adult usually travel free (subject to the official table). Fares only; operator's pier notice prevails.",
            )}
          </p>
        </div>
      </div>

      {/* Official fare table */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <h3 className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-navy-900">
            {pick(lang, "官方票價表", "Official fare table")}
            <span className="ml-1.5 font-medium normal-case tracking-normal text-slate-500">
              {dayLabel} ·{" "}
              {pick(
                lang,
                route.fareClasses.find((c) => c.key === cls)?.zh ?? "單一票價",
                route.fareClasses.find((c) => c.key === cls)?.en ?? "Single fare",
              )}
            </span>
          </h3>
          {route.source.fareUrl && (
            <a
              href={route.source.fareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-[11px] font-semibold text-sea-500 underline-offset-2 hover:underline"
            >
              {pick(lang, "運輸署票價表 CSV ↗", "TD fare CSV ↗")}
            </a>
          )}
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[360px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2">{pick(lang, "乘客", "Passenger")}</th>
                <th className="px-3 py-2">{pick(lang, "單程", "One-way")}</th>
                <th className="px-3 py-2">{pick(lang, "來回票", "Return ticket")}</th>
              </tr>
            </thead>
            <tbody>
              {TABLE_PASSENGERS.map((p) => {
                const singles = singleFares(route, dayClass, cls, p.key);
                const rounds = roundFares(route, dayClass, cls, p.key);
                return (
                  <tr key={p.key} className="border-t border-slate-100 align-top">
                    <td className="whitespace-nowrap px-3 py-2 font-semibold text-navy-900">
                      {pick(lang, p.zh, p.en)}
                    </td>
                    <td className="px-3 py-2 text-navy-900">
                      {singles.length === 0 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <div className="flex flex-col gap-0.5">
                          {singles.map((e, i) => (
                            <span key={i} className="tabular">
                              <span className="font-mono font-bold">{money(e.amount)}</span>
                              {variantLabel(e, lang) && (
                                <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                  {variantLabel(e, lang)}
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-navy-900">
                      {rounds.length === 0 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <div className="flex flex-col gap-0.5">
                          {rounds.map((e, i) => (
                            <span key={i} className="tabular font-mono font-bold">
                              {money(e.amount)}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          {pick(
            lang,
            "票價乃運輸署「持牌渡輪服務時間表及收費表」開放數據（繁體中文 CSV）原價；樂悠咭、月票、多程票、單車及貨物收費未列於此表。",
            "Fares are from the Transport Department “Schedules and Fare Tables of Licensed Ferry Services” open data (Traditional Chinese CSV); JoyYou, monthly/multi-ride tickets, bicycles and freight are not listed here.",
          )}
        </p>
      </div>
    </section>
  );
}
