import { NextResponse } from "next/server";
import { askLLM, groundedAnswer } from "@/lib/agent";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  let body: { message?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const message = (body.message ?? "").trim();
  if (!message) return NextResponse.json({ error: "message required" }, { status: 400 });
  if (message.length > 500) return NextResponse.json({ error: "message too long" }, { status: 400 });

  try {
    // 1) Fetch live CoinGecko data and build a grounded answer.
    const grounded = await groundedAnswer(message);

    // 2) Optional LLM upgrade: if OPENROUTER_API_KEY is set, let the LLM
    //    rephrase the grounded answer with the same data as context.
    //    On any failure (or no key), the grounded answer stands.
    const llmText = await askLLM(message, grounded);

    return NextResponse.json({
      intent: grounded.intent,
      answer: llmText ?? grounded.answer,
      chips: grounded.chips,
      coins: grounded.coins ?? [],
      followups: grounded.followups,
      llm: llmText !== null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "chat failed" },
      { status: 502 }
    );
  }
}
