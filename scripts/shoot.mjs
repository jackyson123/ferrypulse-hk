import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const PORT = process.env.PORT ?? 3417;
const BASE = process.env.BASE ?? `http://127.0.0.1:${PORT}`;
const OUT = process.env.OUT ?? "downloads";
const PREFIX = process.env.PREFIX ?? "ferrypulse-local";
const targets = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 980, height: 1400 },
  { name: "mobile", width: 390, height: 844 },
];

mkdirSync(OUT, { recursive: true });

let server = null;
if (!process.env.BASE) {
  server = spawn("npm", ["run", "start", "--", "-p", String(PORT)], {
    stdio: "ignore",
    env: process.env,
  });
}

async function waitForServer(timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/api/ferry`);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 700));
  }
  throw new Error("server did not start");
}

try {
  await waitForServer();
  const browser = await chromium.launch();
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
    const errors = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `${OUT}/${PREFIX}-${t.name}.png`, fullPage: true });
    console.log(`saved ${OUT}/${PREFIX}-${t.name}.png`, errors.length ? `errors: ${errors.join(" | ")}` : "no errors");
    await context.close();
  }
  await browser.close();
} finally {
  if (server) server.kill("SIGTERM");
}
