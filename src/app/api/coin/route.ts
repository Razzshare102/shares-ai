import { NextResponse } from "next/server";
import { cgFetch } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const days = searchParams.get("days") ?? "7";
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  try {
    const [coin, chart] = await Promise.all([
      cgFetch(`/coins/${encodeURIComponent(id)}`, {
        localization: "false",
        tickers: "false",
        market_data: "true",
        community_data: "false",
        developer_data: "false",
      }),
      cgFetch(`/coins/${encodeURIComponent(id)}/market_chart`, {
        vs_currency: "usd",
        days,
      }),
    ]);
    return NextResponse.json({ coin, chart });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "coin failed" },
      { status: 502 }
    );
  }
}
