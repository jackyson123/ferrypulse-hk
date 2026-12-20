import { expect, test, type Page } from "@playwright/test";

const HYDRATION_PATTERN = /hydrat|did not match|server-rendered|Text content does not match/i;

function collectProblems(page: Page) {
  const problems: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`console: ${msg.text()}`);
    if (msg.type() === "warning" && HYDRATION_PATTERN.test(msg.text())) {
      problems.push(`hydration: ${msg.text()}`);
    }
  });
  page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));
  return problems;
}

async function gotoApp(page: Page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("departure-board")).toBeVisible({ timeout: 45_000 });
  // wait for the Leaflet map chunk & tiles to settle
  await page.waitForTimeout(1500);
}

test("頁面載入：零 console error、零 hydration error、零 page error", async ({ page }) => {
  const problems = collectProblems(page);
  await gotoApp(page);
  expect(problems).toEqual([]);
});

test("冇橫向爆版（scrollWidth <= innerWidth，無元素突出）", async ({ page }) => {
  await gotoApp(page);
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth };
  });
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);

  const wideElements = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const insideScroller = (el: Element) => {
      let node: Element | null = el.parentElement;
      while (node) {
        const overflowX = getComputedStyle(node).overflowX;
        if (overflowX === "auto" || overflowX === "scroll" || overflowX === "hidden") return true;
        node = node.parentElement;
      }
      return false;
    };
    return Array.from(document.querySelectorAll<HTMLElement>("body *"))
      .filter((el) => el.getBoundingClientRect().right > width + 2 && !insideScroller(el))
      .slice(0, 5)
      .map((el) => `${el.tagName}.${(el.getAttribute("class") ?? "").slice(0, 48)}`);
  });
  expect(wideElements).toEqual([]);
});

test("預設航線：中環↔長洲 分瓣登船板、快船／普通渡輪倒數、尾班船提示、班次表、地圖齊全", async ({ page }) => {
  await gotoApp(page);
  await expect(page.getByRole("heading", { name: "中環 ↔ 長洲" })).toBeVisible();
  await expect(page.getByTestId("dual-board")).toBeVisible();
  const boardText = await page.getByTestId("departure-board").innerText();
  expect(boardText).toContain("快船");
  expect(boardText).toContain("普通渡輪");
  // split-flap HH:MM:SS countdowns exposed through the accessible label
  const countdowns = page.getByTestId("departure-board").locator('[role="img"][aria-label*="倒數"]');
  expect(await countdowns.count()).toBeGreaterThanOrEqual(2);
  await expect(countdowns.first()).toHaveAttribute("aria-label", /\d{2}:\d{2}:\d{2}/);
  expect(boardText).toContain("5 號碼頭");
  expect(boardText).toContain("尾班船");
  // split-flap tiles rendered (two HH:MM:SS countdowns = 12 digit tiles)
  const tiles = await page.locator(".flap-tile").count();
  expect(tiles).toBeGreaterThanOrEqual(12);

  // timetable chips
  const panel = page.getByTestId("timetable-panel");
  await expect(panel).toBeVisible();
  const text = await panel.innerText();
  const countMatch = text.match(/共\s*(\d+)\s*班/);
  expect(countMatch).not.toBeNull();
  expect(Number(countMatch![1])).toBeGreaterThan(20);
  const chips = await panel.locator('[data-testid^="sailing-"]').count();
  expect(chips).toBeGreaterThan(20);
  await expect(panel.getByText("下一班", { exact: false }).first()).toBeVisible();

  // Leaflet map with route polylines and pier markers
  await expect(page.locator(".leaflet-container")).toBeVisible();
  const paths = await page.locator(".leaflet-overlay-pane path").count();
  expect(paths).toBeGreaterThan(10);
  const pins = await page.locator(".pier-pin").count();
  expect(pins).toBeGreaterThan(10);

  // HKO warning strip + 1823-backed day class
  await expect(page.getByTestId("hko-warning-strip")).toBeVisible();
  await expect(page.getByTestId("active-day-class")).toBeVisible();
  await expect(page.getByTestId("route-directory")).toBeVisible();
  const cards = await page.locator('[data-testid^="route-card-"]').count();
  expect(cards).toBe(20);
});

test("互動：日子切換、船種切換、人數加減、單程／來回都即時更新", async ({ page }) => {
  await gotoApp(page);
  const calc = page.getByTestId("fare-calculator");
  await expect(calc).toBeVisible();

  // Force the Sunday & public holiday timetable so fares are deterministic.
  await page.getByTestId("day-holiday").click();
  await expect(page.getByTestId("day-mode-manual")).toContainText("檢視中");
  await expect(page.getByTestId("day-mode-manual")).toContainText("星期日及公眾假期");

  // One adult, ordinary ferry, one-way on Sun/PH = HK$24.80
  await page.getByTestId("fare-class-ordinary").click();
  await expect(page.getByTestId("fare-total")).toContainText("24.80");

  // Switch to fast ferry = HK$47.60
  await page.getByTestId("fare-class-fast").click();
  await expect(page.getByTestId("fare-total")).toContainText("47.60");

  // +1 child fast (Sun/PH child fast 23.8) => 71.40
  await page.getByTestId("fare-plus-child").click();
  await expect(page.getByTestId("fare-count-child")).toHaveText("1");
  await expect(page.getByTestId("fare-total")).toContainText("71.40");

  // Return trip: adult day-return fast 64.4 + child 32.2 = 96.60
  await page.getByTestId("fare-trip-round").click();
  await expect(page.getByTestId("fare-total")).toContainText("96.60");

  // ordinary class return: adult 32.0 + child 16.0 = 48.00
  await page.getByTestId("fare-class-ordinary").click();
  await expect(page.getByTestId("fare-total")).toContainText("48.00");

  // JoyYou: add 1 = 24.8 → $2? no: adult 24.8 > 10 → 20% = 5.0 → round 5.0 ⇒ 48 + 10 = 58.00
  await page.getByTestId("fare-plus-joyyou").click();
  await expect(page.getByTestId("fare-total")).toContainText("58.00");

  // Back to auto
  await page.getByTestId("day-auto").click();
  await expect(page.getByTestId("day-mode-manual")).toHaveCount(0);
});

test("切換航線、反方向、班次日子同語言", async ({ page }) => {
  await gotoApp(page);

  // Switch to Central ↔ Mui Wo via route chip
  await page.getByTestId("route-chip-central-muiwo").click();
  await expect(page.getByTestId("departure-board").getByRole("heading", { name: "中環 ↔ 梅窩" })).toBeVisible();
  await expect(page.getByTestId("single-board")).toBeVisible();
  await expect(page.getByTestId("departure-board")).toContainText("6 號碼頭");

  // Reverse direction
  await page.getByTestId("swap-direction").click();
  await expect(page.getByTestId("departure-board")).toContainText("梅窩");
  await expect(page.getByTestId("departure-board").locator("span", { hasText: "梅窩" }).first()).toBeVisible();

  // Manual weekday timetable toggle
  await page.getByTestId("day-weekday").click();
  await expect(page.getByTestId("day-mode-manual")).toContainText("檢視中");
  await page.getByTestId("day-auto").click();

  // Language switch to English
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByTestId("departure-board").getByRole("heading", { name: /Central ↔ Mui Wo/ })).toBeVisible();
  await expect(page.getByTestId("fare-calculator")).toContainText("Group Fare Calculator");
  await page.getByRole("button", { name: "繁", exact: true }).click();
  await expect(page.getByTestId("fare-calculator")).toContainText("團體船費計算機");

  // Route with no weekday Kai Tak departures: present an explanatory empty state
  await page.getByTestId("route-chip-northpoint-kwuntong-kaitak").click();
  await expect(page.getByTestId("departure-board")).toContainText("北角 ↔ 觀塘 ↔ 啟德");
  await page.getByTestId("day-weekday").click();
  await page.getByTestId("swap-direction").click();
  await expect(page.getByTestId("timetable-panel")).toContainText("星期一至五不設");
  await page.getByTestId("day-auto").click();
});

test("收藏航線會存入 localStorage 並喺重載後保留", async ({ page }) => {
  await gotoApp(page);
  await page.getByTestId("favorite-toggle").click();
  await expect(page.getByTestId("favorite-toggle")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("route-chip-central-pengchau").click();
  await page.getByTestId("favorite-toggle").click();
  await expect(page.getByTestId("favorite-toggle")).toHaveAttribute("aria-pressed", "true");

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("departure-board")).toBeVisible({ timeout: 45_000 });
  await page.waitForTimeout(800);
  const favs = await page.evaluate(() => window.localStorage.getItem("ferrypulse-hk:favorites"));
  expect(favs).toContain("central-cheungchau");
  expect(favs).toContain("central-pengchau");
  // favourite star marker is shown on the chip
  await expect(page.getByTestId("route-chip-central-cheungchau")).toContainText("★");
});

test("尾班回程守護：預設回程方向、揀航線／方向、倒數、.ics 下載同分享掣", async ({ page }) => {
  await gotoApp(page);
  const guard = page.getByTestId("last-ferry-guard");
  await expect(guard).toBeVisible();
  await expect(guard).toContainText("尾班回程守護");
  // Board defaults to Central → Cheung Chau, so the guard points at the
  // return leg Cheung Chau → Central.
  await expect(page.getByTestId("guard-dir-1")).toHaveAttribute("aria-pressed", "true");
  await expect(guard).toContainText("長洲 → 中環");
  await expect(page.getByTestId("guard-last-time")).toHaveText(/^\d{2}:\d{2}$/);
  await expect(page.getByTestId("guard-countdown")).toHaveText(/^\d{2,}:\d{2}:\d{2}$/);
  await expect(page.getByTestId("guard-level")).toBeVisible();
  await expect(page.getByTestId("guard-status")).toBeVisible();

  // Pick another return route + direction inside the guard.
  await page.getByTestId("guard-route-select").selectOption("central-muiwo");
  await page.getByTestId("guard-dir-1").click();
  await expect(guard).toContainText("梅窩 → 中環");
  await expect(page.getByTestId("guard-last-time")).toHaveText(/^\d{2}:\d{2}$/);

  // Reminder lead time is selectable; .ics download fires with a .ics name.
  await page.getByTestId("guard-reminder-select").selectOption("30");
  const downloadPromise = page.waitForEvent("download");
  await page.getByTestId("guard-download-ics").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^ferrypulse-last-ferry-central-muiwo-\d{4}-\d{2}-\d{2}\.ics$/);
  await expect(page.getByTestId("guard-feedback")).toBeVisible();

  await expect(page.getByTestId("guard-share")).toBeVisible();
});

test("API 回傳 20 條官方航線同公眾假期資料", async ({ request }) => {
  const res = await request.get("/api/ferry");
  expect(res.status()).toBe(200);
  const json = await res.json();
  expect(Array.isArray(json.routes)).toBe(true);
  expect(json.routes.length).toBe(20);
  const cc = json.routes.find((r: { id: string }) => r.id === "central-cheungchau");
  expect(cc.source.timetableStore).toBe("sunferry");
  expect(cc.t["sun-ph"][0].length).toBeGreaterThan(20);
  expect(cc.t["mon-fri"][0].some((s: { m: number; k: string }) => s.m === 6 * 60 + 10 && s.k === "ordinary")).toBe(true);
  expect(json.holidays.some((h: { date: string }) => h.date === "2026-12-25")).toBe(true);
  expect(Array.isArray(json.warnings)).toBe(true);
  expect(json.sources.length).toBe(4);
  expect(["live", "mixed", "snapshot"]).toContain(json.sources[0].source);
});
