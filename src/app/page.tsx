"use client";

import { useState } from "react";
import ChatPanel from "@/components/ChatPanel";
import MarketsTab from "@/components/MarketsTab";
import SubmitTab from "@/components/SubmitTab";

type Tab = "agent" | "markets" | "submit";

const TABS: { id: Tab; label: string }[] = [
  { id: "agent", label: "$ shares ai" },
  { id: "markets", label: "$ markets" },
  { id: "submit", label: "✓ submit" },
];

export default function Home() {
  const [tab, setTab] = useState<Tab>("agent");
  const [selected, setSelected] = useState<string | null>(null);

  function openCoin(id: string) {
    setSelected(id);
    setTab("markets");
  }

  return (
    <main className="container">
      <header className="site">
        <h1>
          shares-ai<span className="cursor">_</span>
        </h1>
        <p>
          AI agent for crypto markets · live CoinGecko data on Solana · Long Tail hackathon — AI Agents track
        </p>
      </header>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "agent" && <ChatPanel onSelectCoin={openCoin} />}
      {tab === "markets" && <MarketsTab onGoSubmit={() => setTab("submit")} selected={selected} onSelect={setSelected} />}
      {tab === "submit" && <SubmitTab />}

      <footer className="muted small" style={{ marginTop: 32 }}>
        Powered by CoinGecko · Built for the CoinGecko x Superteam Long Tail hackathon (AI Agents track) · Submit
        before 15 Dec 2026, 23:59 UTC · Not financial advice
      </footer>
    </main>
  );
}
