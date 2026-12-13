"use client";

import { useEffect, useRef, useState } from "react";

type Chip = { label: string; value: string; tone?: "up" | "down" };
type CoinRef = { id: string; name: string; symbol: string };

type Msg = {
  role: "user" | "agent";
  text: string;
  chips?: Chip[];
  coins?: CoinRef[];
  followups?: string[];
  llm?: boolean;
};

const EXAMPLES = [
  "How is Solana performing?",
  "Top gainers today",
  "Compare BTC and SOL",
  "What is trending?",
];

export default function ChatPanel({ onSelectCoin }: { onSelectCoin: (id: string) => void }) {
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "agent",
      text: "Hi, I'm Shares AI. Ask me about the crypto market — a coin's price, top gainers, what's trending, or a comparison. I answer from live CoinGecko data only: no guesses, no price predictions, no financial advice.",
      followups: EXAMPLES,
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages, busy]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q }),
      });
      const j = await res.json();
      if (j.error) throw new Error(j.error);
      setMessages((prev) => [
        ...prev,
        {
          role: "agent",
          text: j.answer,
          chips: j.chips ?? [],
          coins: j.coins ?? [],
          followups: j.followups ?? [],
          llm: j.llm === true,
        },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          role: "agent",
          text: `I couldn't fetch live data just now (${e instanceof Error ? e.message : "unknown error"}). Please try again in a moment.`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h2>$ shares ai — ask the market</h2>
      <div className="chat-log" ref={logRef}>
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <div className="who">{m.role === "agent" ? "shares ai" + (m.llm ? " · llm" : " · grounded") : "you"}</div>
            <div>{m.text}</div>
            {m.chips && m.chips.length > 0 && (
              <div className="chips">
                {m.chips.map((c, j) => (
                  <span key={j} className="chip">
                    {c.label}:{" "}
                    <b className={c.tone === "up" ? "up" : c.tone === "down" ? "down" : undefined}>{c.value}</b>
                  </span>
                ))}
              </div>
            )}
            {m.coins && m.coins.length > 0 && (
              <div className="followups">
                {m.coins.map((c) => (
                  <button key={c.id} onClick={() => onSelectCoin(c.id)}>
                    {c.name} →
                  </button>
                ))}
              </div>
            )}
            {m.role === "agent" && m.followups && m.followups.length > 0 && (
              <div className="followups">
                {m.followups.map((f) => (
                  <button key={f} onClick={() => send(f)}>
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && <p className="typing">$ fetching live data…</p>}
      </div>
      <div className="chat-input">
        <input
          type="text"
          placeholder="Ask about a coin, gainers, trending, a comparison…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send(input);
          }}
        />
        <button className="btn" onClick={() => send(input)} disabled={busy || !input.trim()}>
          Ask →
        </button>
      </div>
      <p className="muted small" style={{ marginTop: 8 }}>
        Answers are grounded in live CoinGecko data. Not financial advice.
      </p>
    </div>
  );
}
