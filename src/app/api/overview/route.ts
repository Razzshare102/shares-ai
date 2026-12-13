import { NextResponse } from "next/server";
import { cgFetch, hasProKey, type GlobalData, type MarketCoin, type TrendingCoin } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

type SolPrice = {
  price: number | null;
  change24h: number | null;
  source: "onchain" | "simple";
};

export async function GET() {
  try {
    const [globalRes, coins, trendingRes] = await Promise.all([
      cgFetch<{ data: GlobalData }>("/global"),
      cgFetch<MarketCoin[]>("/coins/markets", {
        vs_currency: "usd",
        order: "market_cap_desc",
        per_page: "20",
        page: "1",
        sparkline: "true",
        price_change_percentage: "24h,7d",
      }),
      cgFetch<{ coins: TrendingCoin[] }>("/search/trending"),
    ]);

    const solCoin = coins.find((c) => c.id === "solana");
    let sol: SolPrice = {
      price: solCoin?.current_price ?? null,
      change24h: solCoin?.price_change_percentage_24h ?? null,
      source: "simple",
    };
    try {
      if (hasProKey()) {
        const onchain = await cgFetch<{
          data: {
            attributes: {
              token_prices: Record<string, string>;
              h24_price_change_percentage: Record<string, string>;
            };
          };
        }>(
          "/onchain/simple/networks/solana/token_price/So11111111111111111111111111111111111111112",
          { include_24hr_price_change: "true" }
        );
        const addr = "So11111111111111111111111111111111111111112";
        const price = parseFloat(onchain.data.attributes.token_prices[addr] ?? "NaN");
        const change = parseFloat(onchain.data.attributes.h24_price_change_percentage[addr] ?? "NaN");
        sol = {
          price: Number.isFinite(price) ? price : solCoin?.current_price ?? null,
          change24h: Number.isFinite(change) ? change : solCoin?.price_change_percentage_24h ?? null,
          source: "onchain",
        };
      } else {
        const simple = await cgFetch<{ solana: { usd: number; usd_24h_change?: number } }>("/simple/price", {
          ids: "solana",
          vs_currencies: "usd",
          include_24h_change: "true",
        });
        // NOTE: the public /simple/price endpoint returns no
        // usd_24h_change field even with include_24h_change=true
        // (verified live 2026-12-05), so fall back to the
        // /coins/markets row for solana.
        const change = simple.solana.usd_24h_change;
        sol = {
          price: simple.solana.usd ?? solCoin?.current_price ?? null,
          change24h:
            typeof change === "number" && Number.isFinite(change)
              ? change
              : solCoin?.price_change_percentage_24h ?? null,
          source: "simple",
        };
      }
    } catch {
      // keep the coins-list fallback above
    }

    return NextResponse.json({
      global: globalRes.data,
      coins,
      trending: trendingRes.coins,
      sol,
      hasKey: hasProKey(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "overview failed" },
      { status: 502 }
    );
  }
}
