import { NextResponse } from "next/server";
import { cgFetch } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") ?? "";
  if (!q.trim()) return NextResponse.json({ coins: [] });
  try {
    const r = await cgFetch<{ coins: { id: string; name: string; symbol: string; thumb: string; market_cap_rank?: number }[] }>("/search", {
      query: q,
    });
    return NextResponse.json({ coins: r.coins.slice(0, 10) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "search failed" },
      { status: 502 }
    );
  }
}
