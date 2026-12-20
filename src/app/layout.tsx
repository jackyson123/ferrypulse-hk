import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://ferrypulse-hk.vercel.app"),
  title: "FerryPulse HK｜香港離島・渡輪實況通",
  description:
    "香港離島及維港渡輪實時登船板：中環↔長洲、梅窩、坪洲、榕樹灣、索罟灣、愉景灣、馬灣及北角↔紅磡・九龍城・觀塘・啟德等 20 條路線，官方時間表快船／普通渡輪倒數、公眾假期自動辨識、碼頭路線圖、團體船費計算機。數據來自運輸署及新渡輪官方開放數據。",
  applicationName: "FerryPulse HK",
  authors: [{ name: "Jacky", url: "https://jackyson.great-site.net/" }],
  keywords: [
    "香港渡輪",
    "離島渡輪",
    "中環至長洲",
    "中環至梅窩",
    "香港渡輪時間表",
    "渡輪票價",
    "新渡輪",
    "港九小輪",
    "Transport Department ferry",
    "Hong Kong ferry timetable",
    "Cheung Chau ferry",
  ],
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    title: "FerryPulse HK｜香港離島・渡輪實況通",
    description:
      "20 條香港渡輪航線：分瓣式登船板快船／普通渡輪倒數、公眾假期自動辨識、路線圖同團體船費計算機。",
    type: "website",
    locale: "zh_HK",
    siteName: "FerryPulse HK",
  },
  twitter: {
    card: "summary_large_image",
    title: "FerryPulse HK｜香港離島・渡輪實況通",
    description: "香港渡輪實時登船板：官方時間表倒數、路線圖、船費計算機。",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#061224",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-HK">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
