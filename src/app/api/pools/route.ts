import { NextResponse } from "next/server";
import { cgFetch, hasProKey, type Pool } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!hasProKey()) {
    return NextResponse.json({
      locked: true,
      message: "Solana pools need a CoinGecko Pro / Analyst API key.",
    });
  }
  try {
    const [trending, screened] = await Promise.all([
      cgFetch<{ data: Pool[] }>("/onchain/networks/solana/trending_pools", {
        include: "base_token,quote_token",
        duration: "24h",
      }),
      cgFetch<{ data: Pool[] }>("/onchain/pools/megafilter", {
        networks: "solana",
      }),
    ]);
    return NextResponse.json({
      locked: false,
      trending: trending.data,
      screened: screened.data,
    });
  } catch (err) {
    return NextResponse.json(
      { locked: false, error: err instanceof Error ? err.message : "pools failed" },
      { status: 502 }
    );
  }
}
