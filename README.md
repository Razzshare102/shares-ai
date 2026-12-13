# Shares AI

A data-grounded crypto market agent powered by CoinGecko data on Solana. Ask
in plain language — "How is Solana performing?", "top gainers today",
"compare BTC and SOL" — and Shares AI fetches live CoinGecko data first, then
answers grounded in those real numbers, with highlight stat chips. No price
predictions, no financial advice, no invented numbers.

Built for the **CoinGecko x Superteam Long Tail hackathon** (AI Agents track).

Submit before **15 Dec 2026, 23:59 UTC** on Superteam Earn:
https://superteam.fun/earn/hackathon/long-tail

## Features

- **Agent chat** — intent detection (price, trending, gainers/losers, compare,
  market overview, pools) + live data fetching + grounded templated answers.
  Optional LLM upgrade: when `OPENROUTER_API_KEY` is set, an OpenRouter free
  model rephrases the grounded answer with the same fetched data as context;
  otherwise the built-in engine answers — no key needed.
- **Market pulse strip** — total market cap, 24h volume, BTC dominance, SOL
  price (onchain when a Pro key is set).
- **Trending searches, Top 20 by market cap** with 7-day sparklines, **top
  gainers / losers (24h)**.
- **Coin detail** — tap any coin for 7/30/90-day price charts and full stats.
- **Solana pools** — trending DEX pools + megafilter screener (needs a
  CoinGecko Pro / Analyst key; locked state with a key form otherwise).
- **Watchlist** — persists in localStorage.
- Dark terminal style, like a trading terminal.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in your keys (optional)
npm run dev                  # http://localhost:3000
npm run build && npm start   # production
```

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `COINGECKO_API_KEY` | No | CoinGecko Pro / Analyst key. Unlocks Solana onchain pools, trending pools and the megafilter screener. Without it, everything works on public endpoints. |
| `OPENROUTER_API_KEY` | No | Optional LLM upgrade for the chat agent. Without it, the grounded template engine answers. |

On Vercel, set these in Project Settings → Environment Variables and redeploy.
Never commit a real key: `.env*` is git-ignored.

## How CoinGecko API is used

All CoinGecko calls go through server-side Next.js API routes only
(`src/app/api/*`); the key never leaves the server. With a key, requests use
the Pro API (`https://pro-api.coingecko.com/api/v3`, header
`x-cg-pro-api-key`); without one they use the public API
(`https://api.coingecko.com/api/v3`).

Endpoints used:

- `GET /global` — total market cap, 24h volume, BTC dominance (pulse strip).
- `GET /coins/markets` — Top 20 table, gainers/losers, compare, SOL fallback
  price/change.
- `GET /search/trending` — trending searches.
- `GET /search` — coin search and agent coin-name resolution.
- `GET /coins/{id}` and `GET /coins/{id}/market_chart` — coin detail and
  7/30/90-day charts.
- `GET /simple/price` — SOL price fallback (note: the public endpoint returns
  no `usd_24h_change` field even with `include_24h_change=true`, verified live
  2026-12-05 — the route falls back to the `/coins/markets` row).
- `GET /onchain/simple/networks/solana/token_price/{address}` — SOL onchain
  price + 24h change (Pro only).
- `GET /onchain/networks/solana/trending_pools` and
  `GET /onchain/pools/megafilter` — Solana trending pools and screened pools
  (Pro only).

The agent's answers are built from the data these endpoints return at request
time — the numbers in every answer and stat chip come from a live fetch, never
from training data or memory.

## How Solana is used

- **SOL spotlight** — live SOL price, 24h change and market stats on every
  view, served from CoinGecko's Solana onchain endpoint when a Pro key is set.
- **Solana DEX pools** — trending pools and the megafilter screener read
  onchain pool data on the Solana network (prices, 24h change, volume,
  liquidity, buy/sell counts).
- **Solana coins** — the market tables, trending list and agent answers cover
  Solana ecosystem tokens (SOL, BONK, JUP, RAY, ORCA, JITO and more) alongside
  the wider market, with tap-through to per-coin charts.

## Screenshots

![Agent chat answering with live CoinGecko data](public/screenshots/chat.png)
![Markets — top coins, gainers and losers](public/screenshots/markets.png)
![Solana trending pools and screener](public/screenshots/pools.png)
![Code behind the agent](public/screenshots/code.png)

## Demo video

Under 3 minutes, coding style: terminal, the first SOL onchain API call, the
agent answering live questions, the Markets tab, and the Submit checklist.

## License

MIT
