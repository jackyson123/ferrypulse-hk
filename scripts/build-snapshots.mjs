#!/usr/bin/env node
/**
 * Refreshes the bundled official-data snapshots used as fallbacks when an
 * upstream government / operator endpoint is unreachable at request time.
 *
 *   npm run snapshots
 *
 * Sources (all official):
 *  - Transport Department licensed ferry timetables & fare tables
 *    (data.gov.hk package hk-td-wcms_8-ferry-services-tt-ft), Traditional Chinese CSV
 *  - Sun Ferry official timetable CSVs (sunferry-timetables-timetables)
 *  - 1823 Hong Kong Public Holidays JSON (tc.json)
 *  - Hong Kong Observatory active warnings summary (warnsum)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const outDir = resolve(root, "src/lib/snapshots");
const manifest = JSON.parse(
  readFileSync(resolve(root, "src/lib/ferry/source-manifest.json"), "utf8"),
);

const UA =
  "Mozilla/5.0 (compatible; FerryPulseHK/1.0; +https://ferrypulse-hk.vercel.app) AppleWebKit/537.36";

async function getText(url, timeoutMs = 20000) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { "User-Agent": UA, Accept: "text/csv,application/json,text/plain,*/*" },
  });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.text();
}

async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function stripBom(text) {
  return text.replace(/^\uFEFF/, "");
}

const capturedAt = new Date().toISOString();
mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------------------
// 1) Transport Department CSVs
// ---------------------------------------------------------------------------
const tdFiles = {};
await pool(manifest.td.files, 6, async (f) => {
  const text = stripBom(await getText(f.url));
  tdFiles[f.key] = { kind: f.kind, name: f.name, url: f.url, text };
});

writeFileSync(
  resolve(outDir, "td-snapshots.json"),
  JSON.stringify(
    {
      capturedAt,
      package: manifest.td.package,
      datasetUrl: manifest.td.datasetUrl,
      specUrl: manifest.td.specUrl,
      files: tdFiles,
    },
    null,
    0,
  ) + "\n",
);
console.log(`td-snapshots.json: ${Object.keys(tdFiles).length} files`);

// ---------------------------------------------------------------------------
// 2) Sun Ferry official timetable CSVs
// ---------------------------------------------------------------------------
const sfFiles = {};
await pool(manifest.sunferry.files, 4, async (f) => {
  const res = await fetch(f.url, {
    signal: AbortSignal.timeout(20000),
    headers: { "User-Agent": UA },
  });
  if (!res.ok) throw new Error(`${f.url} → HTTP ${res.status}`);
  const text = stripBom(await res.text());
  sfFiles[f.key] = {
    kind: f.kind,
    url: f.url,
    lastModified: res.headers.get("last-modified"),
    text,
  };
});

writeFileSync(
  resolve(outDir, "sunferry-snapshots.json"),
  JSON.stringify(
    {
      capturedAt,
      package: manifest.sunferry.package,
      indexUrl: manifest.sunferry.indexUrl,
      files: sfFiles,
    },
    null,
    0,
  ) + "\n",
);
console.log(`sunferry-snapshots.json: ${Object.keys(sfFiles).length} files`);

// ---------------------------------------------------------------------------
// 3) 1823 public holidays (tc.json iCalendar-in-JSON)
// ---------------------------------------------------------------------------
const holidaysRaw = JSON.parse(stripBom(await getText(manifest.holidays.url)));
const holidays = [];
for (const cal of holidaysRaw.vcalendar ?? []) {
  for (const ev of cal.vevent ?? []) {
    const start = Array.isArray(ev.dtstart) ? ev.dtstart[0] : ev.dtstart;
    if (typeof start !== "string" || !/^\d{8}/.test(start)) continue;
    holidays.push({
      date: `${start.slice(0, 4)}-${start.slice(4, 6)}-${start.slice(6, 8)}`,
      name: typeof ev.summary === "string" ? ev.summary : "",
    });
  }
}
holidays.sort((a, b) => a.date.localeCompare(b.date));
writeFileSync(
  resolve(outDir, "holidays-snapshot.json"),
  JSON.stringify(
    { capturedAt, source: manifest.holidays.url, pageUrl: manifest.holidays.pageUrl, holidays },
    null,
    0,
  ) + "\n",
);
console.log(`holidays-snapshot.json: ${holidays.length} holidays`);

// ---------------------------------------------------------------------------
// 4) HKO warnsum
// ---------------------------------------------------------------------------
const warnsum = JSON.parse(await getText(manifest.hko.warnsumUrl));
writeFileSync(
  resolve(outDir, "hko-warnsum-snapshot.json"),
  JSON.stringify(
    { capturedAt, source: manifest.hko.warnsumUrl, pageUrl: manifest.hko.pageUrl, warnings: warnsum },
    null,
    0,
  ) + "\n",
);
console.log(`hko-warnsum-snapshot.json: ${Object.keys(warnsum).length} active warnings`);
