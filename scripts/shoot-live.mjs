/**
 * Live verification: loads the deployed site across three viewports, checks
 * for console / page errors, hydration warnings, horizontal overflow and
 * key UI elements, then saves screenshots.
 *
 *   BASE=https://ferrypulse-hk.vercel.app OUT=downloads PREFIX=ferrypulse-hk node scripts/shoot-live.mjs
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.env.BASE ?? "https://ferrypulse-hk.vercel.app";
const OUT = resolve(process.env.OUT ?? "downloads");
const PREFIX = process.env.PREFIX ?? "ferrypulse-hk";
const HYDRATION_PATTERN = /hydrat|did not match|server-rendered|Text content does not match/i;

const targets = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 980, height: 1400 },
  { name: "mobile", width: 390, height: 844 },
];

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const summary = [];
let failed = false;

for (const t of targets) {
  const context = await browser.newContext({
    viewport: { width: t.width, height: t.height },
    locale: "zh-HK",
    timezoneId: "Asia/Hong_Kong",
    deviceScaleFactor: 2,
    isMobile: t.width < 700,
    hasTouch: t.width < 1000,
  });
  const page = await context.newPage();
  const problems = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`console: ${msg.text()}`);
    if (msg.type() === "warning" && HYDRATION_PATTERN.test(msg.text())) problems.push(`hydration: ${msg.text()}`);
  });
  page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));

  const res = await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.getByTestId("departure-board").waitFor({ state: "visible", timeout: 45_000 });
  await page.waitForTimeout(2500);

  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      flapTiles: document.querySelectorAll(".flap-tile").length,
      sailingChips: document.querySelectorAll('[data-testid^="sailing-"]').length,
      routeCards: document.querySelectorAll('[data-testid^="route-card-"]').length,
      leafletPaths: document.querySelectorAll(".leaflet-overlay-pane path").length,
      hasWarningStrip: Boolean(document.querySelector('[data-testid="hko-warning-strip"]')),
      title: document.title,
    };
  });

  const status = res?.status() ?? 0;
  const overflow = metrics.scrollWidth > metrics.clientWidth + 1;
  const ok = status === 200 && problems.length === 0 && !overflow && metrics.routeCards === 20 && metrics.flapTiles >= 12;
  if (!ok) failed = true;

  const shot = `${OUT}/${PREFIX}-${t.name}.png`;
  await page.screenshot({ path: shot, fullPage: true });
  summary.push({ viewport: `${t.width}x${t.height}`, name: t.name, status, ok, overflow, problems, shot, ...metrics });
  console.log(JSON.stringify(summary[summary.length - 1]));
  await context.close();
}

await browser.close();
console.log(failed ? "LIVE CHECK: FAILED" : "LIVE CHECK: ALL OK");
process.exit(failed ? 1 : 0);
