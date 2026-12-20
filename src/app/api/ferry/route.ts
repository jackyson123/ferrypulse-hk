import { NextResponse } from "next/server";
import { loadFerryData } from "@/lib/ferry/feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/ferry
 * Returns the full parsed ferry dataset (20 routes with official timetables,
 * fares, public holidays and HKO warnings), with live fetch → in-memory cache
 * → bundled official snapshot fallback handled by loadFerryData().
 */
export async function GET() {
  const data = await loadFerryData(Date.now());
  return NextResponse.json(data, {
    status: 200,
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=1800" },
  });
}
