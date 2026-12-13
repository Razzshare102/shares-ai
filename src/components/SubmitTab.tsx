"use client";

import { useEffect, useState } from "react";

const ITEMS = [
  "Ask Shares AI a market question and get a grounded answer",
  "Show live CoinGecko data: prices, market cap, volume, dominance",
  "Top gainers and losers update from live data",
  "Coin detail with 7/30/90-day charts",
  "Solana onchain pools + megafilter screener (needs a Pro key)",
  "Watchlist persists across visits",
  "Answers never predict prices or give financial advice",
  "Tested live on Vercel",
];

const KEY = "shares-ai-submit-checklist";

function load(): boolean[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as boolean[];
  } catch {
    /* ignore */
  }
  return ITEMS.map(() => false);
}

export default function SubmitTab() {
  const [done, setDone] = useState<boolean[]>(() => ITEMS.map(() => false));
  const [key, setKey] = useState("");
  const [keyState, setKeyState] = useState<"idle" | "checking" | "valid" | "invalid">("idle");

  useEffect(() => setDone(load()), []);

  const doneCount = done.filter(Boolean).length;

  function toggle(i: number) {
    setDone((prev) => {
      const next = prev.map((v, j) => (j === i ? !v : v));
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  async function validateKey() {
    if (!key.trim()) return;
    setKeyState("checking");
    try {
      const res = await fetch("/api/key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: key.trim() }),
      });
      const j = await res.json();
      setKeyState(j.valid ? "valid" : "invalid");
    } catch {
      setKeyState("invalid");
    }
  }

  return (
    <div>
      <div className="card">
        <h2>$ hackathon track</h2>
        <p>
          <strong>AI Agents — CoinGecko</strong>
        </p>
        <p className="muted">
          Shares AI is an agent that researches the market with live CoinGecko data: it fetches prices, gainers,
          trending coins and Solana onchain pools first, then answers grounded in those real numbers. No predictions,
          no invented data.
        </p>
        <p className="muted small">
          Submit before <strong>15 Dec 2026 · 23:59 UTC</strong> on Superteam Earn.
        </p>
      </div>

      <div className="card">
        <h2>$ submission checklist — {doneCount}/{ITEMS.length} done</h2>
        <ul className="checklist">
          {ITEMS.map((item, i) => (
            <li key={item} className={done[i] ? "done" : ""} onClick={() => toggle(i)}>
              <span className="box">{done[i] ? "[x]" : "[ ]"}</span>
              <span className="txt">{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h2>$ api key</h2>
        <p className="muted small">
          A CoinGecko Pro / Analyst key unlocks the Solana pools section. Registered Long Tail builders get a free
          Analyst key until 31 Dec 2026. This form only validates the key in memory — for the deployed site, set{" "}
          <code>COINGECKO_API_KEY</code> in Vercel → Project Settings → Environment Variables and redeploy. The key is
          never sent to the browser beyond this check.
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            type="password"
            placeholder="CG-…"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setKeyState("idle");
            }}
          />
          <button className="btn" onClick={validateKey} disabled={!key.trim() || keyState === "checking"}>
            {keyState === "checking" ? "Checking…" : "Validate key"}
          </button>
        </div>
        {keyState === "valid" && <p className="up">✓ Valid Pro key — add it as COINGECKO_API_KEY in Vercel.</p>}
        {keyState === "invalid" && <p className="error">That key did not validate against the Pro API.</p>}
      </div>

      <div className="card">
        <h2>$ links</h2>
        <ul>
          <li>
            <a href="https://superteam.fun/earn/hackathon/long-tail" target="_blank" rel="noreferrer">
              Long Tail hackathon on Superteam Earn
            </a>
          </li>
          <li>
            <a href="https://faint-thicket-5vqq.here.now/start/index.html" target="_blank" rel="noreferrer">
              Builder kit — start guide
            </a>
          </li>
          <li>
            <a href="https://docs.coingecko.com/reference/introduction" target="_blank" rel="noreferrer">
              CoinGecko API docs
            </a>
          </li>
          <li>
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
              CoinGecko API plans
            </a>
          </li>
        </ul>
      </div>
    </div>
  );
}
