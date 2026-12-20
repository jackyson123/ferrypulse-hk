# FerryPulse HK ｜ 香港離島・渡輪實況通

**香港離島及維港渡輪的「分瓣式（Split-Flap）登船板」**：20 條持牌渡輪航線的官方時間表倒數（快船／普通渡輪分開顯示）、今日尾班船提示、公眾假期自動辨識、互動碼頭路線圖、團體船費計算機同收藏航線。

Live: **https://ferrypulse-hk.vercel.app**

> A Split-Flap pier departure board for Hong Kong's licensed ferry routes: live countdowns for fast and ordinary ferries, official Transport Department timetables and fare tables, automatic public-holiday schedule detection (1823), a Leaflet pier & route map, a group fare calculator (Adult / Child / Senior / JoyYou), HKO marine/wind warnings, favourites and a TC/EN toggle — all parsed from official open data, with bundled official snapshots as fallback.

---

## 功能 Features

### 分瓣式登船板 · Split-flap pier departure board
- 揀選航線同方向後，板面以經典 Solari 分瓣字粒顯示 **快船 Fast Ferry** 同 **普通渡輪 Ordinary Ferry** 嘅 `HH:MM:SS` 倒數、開出時間、碼頭編號（例如「5 號碼頭」）同再下班班次。
- 每塊字粒有輕量 CSS 翻頁動畫（`flapIn`，320ms），每秒只翻動改變咗嘅字粒，冇 per-frame JS，亦尊重 `prefers-reduced-motion`。
- **尾班船提示**：板底即時顯示「今日（班次表）尾班船 HH:MM · 今日仲有 N 班」；到尾班或尾班已開出時會轉色警示，並顯示下一班（可能係明日）。
- 只有單一船種嘅航線（例如坪洲、榕樹灣、索罟灣、愉景灣、馬灣、北角↔紅磡）會用一個大倒數面板加「其後班次」；中央↔長洲同屯門↔大澳等有快／普通船之分嘅航線會分兩欄顯示。

### 20 條航線 · 20 official routes
| 分區 | 航線 |
| --- | --- |
| 離島 | 中環↔長洲、中環↔梅窩、中環↔坪洲、中環↔榕樹灣、中環↔索罟灣、坪洲↔長洲（橫水渡，經梅窩・芝蔴灣） |
| 維港 | 中環↔紅磡、北角↔紅磡、北角↔九龍城、北角↔觀塘↔啟德、西灣河↔觀塘、西灣河↔三家村 |
| 大嶼山・新界西 | 中環↔愉景灣（含愉景灣北班次）、中環↔馬灣（珀麗灣）、馬灣↔荃灣、屯門↔東涌↔沙螺灣↔大澳、愉景灣↔梅窩、坪洲↔愉景灣（經聖母神樂院） |
| 香港仔・南丫島 | 香港仔↔索罟灣（經模達）、香港仔↔榕樹灣（經北角村） |

### 互動碼頭路線圖 · Leaflet route & pier map
- 深色航海圖：所選航線以航線顏色虛線動畫顯示，其餘路線淡淡做背景；所有碼頭都有可點擊標記，彈出視窗列出途經航線，一撳即切換。
- 多站航線（橫水渡、屯門↔大澳、香港仔↔索罟灣／榕樹灣、愉景灣↔梅窩、坪洲↔愉景灣）會按中途站畫出路線。

### 公眾假期自動辨識 · Automatic day-class detection
- 由 **1823 香港公眾假期 JSON**（`https://www.1823.gov.hk/common/ical/tc.json`）讀取假期日曆；今日（香港時間 UTC+8）若係星期日或公眾假期，自動套用「星期日及公眾假期」班次表同票價。
- 手動切換：`星期一至六` / `星期日及公眾假期`，或撳「自動（跟今日）」返回自動。星期六有獨立班次嘅航線（愉景灣、馬灣、珀麗灣↔荃灣、北角↔觀塘↔啟德、香港仔↔索罟灣等）會按日曆分辨。
- 班次表所有日子同時間都用 **明確 epoch + UTC+8 數學** 計算，完全唔用 `toLocaleString`／`localeCompare('zh-HK')`，避免 Node 同 Chrome ICU 差異造成 React hydration mismatch。

### 團體船費計算機 · Group fare calculator
- 乘客類別：成人 Adult、小童 Child（3–11）、長者 Senior（65+）、樂悠咭 JoyYou（60–64）。
- 船種／客位：中央↔長洲分普通船（普通客位）／普通船（豪華客位）／高速船；屯門↔大澳分高速船／普通船；其他航線單一票價。
- 單程／來回：有官方即日來回票或假日來回票時自動採用較平者，並顯示比兩程單程平幾多。
- 樂悠咭按政府「兩蚊兩折」（2026-04-03 起）：成人票價 ≤ $10 收 $2；> $10 收成人價 20%，四捨五入至 $0.1；豪華位不適用。
- 官方票價表未列某類乘客（例如坪洲↔愉景灣冇長者票）時會直接顯示「票價表未列」，唔會自行估算。
- 同步顯示該班次日、客位嘅官方單程／來回票價表，並連去運輸署票價表 CSV 原文。

### 天文台警告 · HKO marine & wind alerts
- 讀取天文台 `warnsum`：強烈季候風信號、熱帶氣旋警告信號、雷暴、暴雨（黃／紅／黑）、寒冷、酷熱、火災危險等；海事相關警告會加註對渡輪服務嘅影響提示。

### 尾班回程守護 · Return last-ferry guard
- 登船板下面嘅「🛟 尾班回程守護」預設指向你而家睇緊航線嘅**回程方向**（例如板面係中環→長洲，守護就係長洲→中環），亦可喺守護入面獨立揀任何一條航線同回程方向。
- 即時顯示今日（跟實際日子班次，公眾假期自動跟 1823 假期表）**尾班回程船時間、船種、上船碼頭、HH:MM:SS 倒數**、該服務日仲有幾多班同尾二班時間；警告分四級：🟢 時間充裕／🟡 兩小時內／🟠 一小時內／🔴 30 分鐘內即將開出。尾班船係翌日凌晨（例如 00:30 +1）會標明。
- 今日尾班已開出、或者今日該方向根本冇船（例如平日不設啟德開出班次）時，會自動跳去**下一服務日嘅尾班船**並講明，唔會空白。
- **日曆提醒**：揀開船前 30／60／90／120 分鐘，一撳下載 `.ics`（含 `VALARM`、上船碼頭同班次表日子），匯入手機日曆即會響鬧提醒去碼頭；提醒時間已過會事先提示。
- **分享**：一撳用 Web Share 分享尾班船時間畀同行朋友，唔支援嘅瀏覽器自動改為複製到剪貼簿。
- 全部用返現有官方時間表資料計算，冇新增外部數據。

### 收藏・雙語 · Favourites & bilingual TC/EN
- 心星收藏航線（`localStorage`：`ferrypulse-hk:favorites`），重載後保留，路線掣同目錄卡即時同步。
- 繁體中文／English 一撳切換（所有介面、日期、警告、旗標都有雙語）。

---

## 官方數據來源 Official data sources

| 資料 | 來源 |
| --- | --- |
| 持牌渡輪服務時間表及收費表（20 條航線，繁體中文 CSV） | 運輸署 data.gov.hk package [`hk-td-wcms_8-ferry-services-tt-ft`](https://data.gov.hk/en-data/dataset/hk-td-wcms_8-ferry-services-tt-ft) |
| 資料規格（備註代碼、船種、航程、碼頭位置） | [TD Data Specification PDF](https://www.td.gov.hk/datagovhk_td/ferry-tt-ft/resources/en/dataspec/franchised_and_licensed_ferry_time_and_fare_tables_dataspec_eng.pdf) |
| 新渡輪官方時間表 CSV（中環↔長洲、中環↔梅窩、橫水渡、北角↔紅磡、北角↔九龍城）— **時間表嘅主要來源** | 新渡輪官網 timetable CSV / data.gov.hk [`sunferry-timetables-timetables`](https://data.gov.hk/en-data/dataset/sunferry-timetables-timetables) |
| 香港公眾假期（iCalendar-in-JSON） | [1823 `tc.json`](https://www.1823.gov.hk/common/ical/tc.json) |
| 生效天氣警告 | [香港天文台 `warnsum`](https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=tc) |
| 富裕小輪 ETA（data.gov.hk `ff-fortune-schedule2`） | 端點 `https://www.hongkongwatertaxi.com.hk/eta/?route={route_code}` 於 2026-12-20 實測回 **404**，未能使用；因此富裕小輪三條航線（中環↔紅磡、北角↔觀塘↔啟德、屯門↔東涌↔沙螺灣↔大澳）一律用運輸署官方時間表。 |

### 班次表資料處理 Notes
- **新渡輪 5 條航線**：以新渡輪官方時間表 CSV 為主（比運輸署資料更新，例如北角↔紅磡／九龍城有獨立星期一至五及星期六、日、公眾假期班次；長洲 08:10 高速船為星期一至六），運輸署 CSV 為後備及核對來源。
- **其餘 15 條航線**：用運輸署時間表 CSV，按《資料規格》解讀備註代碼（eg. 長洲：`1` 普通渡輪、`2` 只限星期一至五、`3` 普通渡輪只限星期六、`4` 普通渡輪只限星期一至五、`5` 400 客位高速船只限星期一至五、`6` 翌日；梅窩：`1` 翌日、`2` 400 客位高速船）。
- **翌日航班**：`12:30 a.m.`（00:30）於時間表算作「翌日（+1）」；新渡輪 CSV 將 00:30 排喺每日最前，程式按 00:xx 規則對應運輸署「翌日」標記。
- **公眾假期**：星期日及公眾假期一律用 `sun-ph` 班次表及票價；星期六唔當假期，用 `sat`（部分航線同平日相同）。
- **多站航線**：橫水渡以坪洲／長洲開出班次做兩個方向（途經梅窩、芝蔴灣）；屯門↔大澳以屯門／大澳開出班次做兩個方向（途經東涌、沙螺灣，另有東涌及沙螺灣短途班次未列）。其餘中途站嘅分段班次以營運商公佈為準。

### 快取與後備 Caching & fallback
1. `/api/ferry` 及 Server Component 經 `loadFerryData()` 讀資料，**15 分鐘記憶體快取**。
2. 每次刷新同時向官方端點拉 46 個運輸署 CSV、5 個新渡輪 CSV、1823 公眾假期、天文台警告（每個請求 7 秒 timeout，並發上限 6／4）；任何一個失敗都逐個檔案退回 **內建官方快照**（`src/lib/snapshots/*.json`），並喺頁尾標明「即時／即時＋快照／內建快照」。
3. 快照可用 `npm run snapshots` 重新由官方端點抓取。

---

## 技術 Tech stack

- **Next.js 15**（App Router）· **React 19** · **TypeScript** · **Tailwind CSS 3**
- **Leaflet 1.9 + react-leaflet 5**（深色 Esri 圖層）
- **Vitest** 單元測試（時間／日子／班次引擎／票價計算）· **Playwright** E2E（1440×900、980×1400、390×844）
- Vercel Function Region：**`hkg1`**（`vercel.json` 指定 `regions: ["hkg1"]`，API route `runtime = "nodejs"`）

### 本機開發 Local development
```bash
npm install
npm run dev          # http://localhost:3000
npm run snapshots    # 重新抓官方 CSV／JSON 生成內建快照
npm test             # Vitest 單元測試
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run build && npm run start
npm run test:e2e     # Playwright：3 個 viewport 嘅 smoke + 互動測試
```

### 環境變數 Environment
冇需要任何 API key。`VERCEL_REGION` 由 Vercel 自動注入，並顯示於頁尾。

### API
- `GET /api/ferry` — 回傳完整資料集（20 條航線嘅解析班次表、官方票價、公眾假期、天文台警告、來源狀態）。`Cache-Control: public, s-maxage=300, stale-while-revalidate=1800`。

### 部署 Deploy
已配置 `vercel.json`（framework nextjs、function region `hkg1`）。Vercel 匯入 GitHub repo 後會自動 build 同部署；GitHub push 觸發新 deployment。

---

## 專案結構 Project structure
```
src/
  app/
    layout.tsx            metadata / viewport
    page.tsx              server component → loadFerryData() → <FerryPulseApp/>
    globals.css           navy/brass theme、分瓣字粒 flapIn、Leaflet 深色樣式
    api/ferry/route.ts    GET /api/ferry (nodejs, hkg1)
  components/
    FerryPulseApp.tsx     client root：state、時鐘、收藏、語言、版面
    Header.tsx            sticky header：HKT 時鐘、日子班次、語言、數據狀態
    WarningStrip.tsx      天文台警告
    DepartureBoard.tsx    分瓣登船板（快船／普通渡輪倒數、尾班船）
    LastFerryGuard.tsx    尾班回程守護（揀回程航線／方向、倒數警告、.ics 下載、分享）
    SplitFlap.tsx         Solari 分瓣字粒（純 CSS 動畫）
    RouteMap.tsx          Leaflet 航線及碼頭地圖
    DayToggle.tsx         平日／星期六 vs 星期日及公眾假期 + 自動
    TimetablePanel.tsx    今日班次表（全部班次 chips、下一班、尾班）
    FareCalculator.tsx    團體船費計算機 + 官方票價表
    RouteDirectory.tsx    20 條航線目錄卡（下一班 + 收藏）
    Footer.tsx            來源、更新時間、備註
  lib/ferry/
    types.ts              shared types
    parse.ts              CSV／時間／服務日子／價格解析
    routes.ts             20 條航線目錄（碼頭座標、來源、備註語義、票價設定）
    build.ts              官方 CSV → ClientRoute 班次表／票價
    feed.ts               即時抓取 + 記憶體快取 + 快照後備（TD／Sun Ferry／1823／HKO）
    schedule.ts           HKT epoch 計算、日子班次、下一班、尾班
    last-ferry.ts         尾班回程守護邏輯、警告級別、.ics 生成、分享文字
    fare.ts               票價查詢、樂悠咭 $2/20%、團體總計
    i18n.ts / route-order.ts  雙語標籤與分區次序
    source-manifest.json  官方 CSV 清單同 URL
  lib/snapshots/          內建官方快照（td / sunferry / holidays / hko）
scripts/
  build-snapshots.mjs     重新抓官方快照（npm run snapshots）
  shoot.mjs               本機截圖
tests/ferry.test.ts       Vitest 單元測試
tests/last-ferry.test.ts  尾班回程守護／.ics／分享文字單元測試
e2e/smoke.spec.ts         Playwright E2E（3 viewports）
```

---

## 免責聲明 Disclaimer
本項目為非官方工具，與運輸署、新渡輪、港九小輪、富裕小輪、珀麗灣客運、愉景灣交通、全記渡、翠華船務、珊瑚海船務、坪洲街渡及任何渡輪營運商無關。班次同票價以碼頭及營運商最新公佈為準；颱風、暴雨或強烈季候風期間渡輪服務可能暫停或調整，出發前請向營運商確認。票價以港元計算，只計船費。

## License
MIT © 2026 Jacky — see [LICENSE](./LICENSE).
