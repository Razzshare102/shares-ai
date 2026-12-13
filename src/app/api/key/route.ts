import { NextResponse } from "next/server";
import { validateProKey } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

/** Validates a candidate key in memory only. Nothing is stored server-side;
 *  a real key belongs in the COINGECKO_API_KEY env var at deploy time. */
export async function POST(req: Request) {
  let body: { apiKey?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const apiKey = (body.apiKey ?? "").trim();
  if (!apiKey) return NextResponse.json({ valid: false });
  try {
    const valid = await validateProKey(apiKey);
    return NextResponse.json({ valid });
  } catch {
    return NextResponse.json({ valid: false });
  }
}
