import { NextResponse } from "next/server";
import { cgFetch, type MarketCoin } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const coins = await cgFetch<MarketCoin[]>("/coins/markets", {
      vs_currency: "usd",
      order: "market_cap_desc",
      per_page: "100",
      page: "1",
      sparkline: "false",
      price_change_percentage: "24h",
    });
    const sorted = [...coins].sort(
      (a, b) => (b.price_change_percentage_24h ?? 0) - (a.price_change_percentage_24h ?? 0)
    );
    return NextResponse.json({
      gainers: sorted.slice(0, 10),
      losers: sorted.slice(-10).reverse(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "gainers failed" },
      { status: 502 }
    );
  }
}
