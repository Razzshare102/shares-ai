import {
  cgFetch,
  fmtPct,
  fmtPrice,
  fmtUsd,
  hasProKey,
  KNOWN_COINS,
  type MarketCoin,
  type GlobalData,
  type TrendingCoin,
  type Pool,
} from "./coingecko";

export type AgentChip = { label: string; value: string; tone?: "up" | "down" };

export type AgentResult = {
  intent: string;
  answer: string;
  chips: AgentChip[];
  coins?: { id: string; name: string; symbol: string }[];
  followups: string[];
};

type Intent = "compare" | "gainers" | "losers" | "trending" | "price" | "overview" | "pools" | "help";

function tokens(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

async function resolveCoinId(word: string): Promise<string | null> {
  const known = KNOWN_COINS[word];
  if (known) return known;
  try {
    const r = await cgFetch<{ coins: { id: string; name: string; symbol: string }[] }>("/search", {
      query: word,
    });
    return r.coins[0]?.id ?? null;
  } catch {
    return null;
  }
}

function detectIntent(q: string, toks: string[]): { intent: Intent; words: string[] } {
  const has = (...ws: string[]) => ws.some((w) => toks.includes(w));
  const words = toks.filter(
    (t) =>
      ![
        "how", "is", "the", "a", "an", "and", "vs", "versus", "compare", "comparison",
        "today", "top", "best", "worst", "price", "performing", "doing", "doing",
        "what", "show", "me", "give", "list", "of", "for", "in", "on", "are",
        "coin", "coins", "crypto", "market", "markets", "right", "now", "currently",
        "please", "tell", "about", "us", "usd", "change", "gainers", "losers",
      ].includes(t)
  );
  if (has("compare", "versus", "vs")) return { intent: "compare", words };
  if (has("gainer", "gainers", "gaining", "winners", "pumping", "moon")) return { intent: "gainers", words };
  if (has("loser", "losers", "losing", "dropping", "dumping", "down")) return { intent: "losers", words };
  if (has("trending", "trend", "hot", "popular", "buzzing")) return { intent: "trending", words };
  if (has("pool", "pools", "dex", "liquidity", "screener")) return { intent: "pools", words };
  if (has("help", "hello", "hi", "hey", "start")) return { intent: "help", words };
  if (has("overview", "overall", "whole", "summary", "state")) return { intent: "overview", words };
  if (words.length > 0) return { intent: "price", words };
  return { intent: "overview", words };
}

async function fetchMarkets(ids?: string[], perPage = 100): Promise<MarketCoin[]> {
  const params: Record<string, string> = {
    vs_currency: "usd",
    order: "market_cap_desc",
    per_page: String(perPage),
    page: "1",
    sparkline: "false",
    price_change_percentage: "24h,7d",
  };
  if (ids) params.ids = ids.join(",");
  return cgFetch<MarketCoin[]>("/coins/markets", params);
}

type CoinDetail = {
  id: string;
  symbol: string;
  name: string;
  image?: { large?: string };
  market_data?: {
    current_price?: { usd?: number };
    market_cap?: { usd?: number };
    total_volume?: { usd?: number };
    high_24h?: { usd?: number };
    low_24h?: { usd?: number };
    price_change_percentage_24h?: number;
    price_change_percentage_7d?: number;
    price_change_percentage_30d?: number;
    ath?: { usd?: number };
    atl?: { usd?: number };
    circulating_supply?: number;
  };
  description?: { en?: string };
};

async function coinDetail(id: string): Promise<{ coin: CoinDetail; chart7: [number, number][] }> {
  const [coin, chart] = await Promise.all([
    cgFetch<CoinDetail>(`/coins/${encodeURIComponent(id)}`, {
      localization: "false",
      tickers: "false",
      market_data: "true",
      community_data: "false",
      developer_data: "false",
    }),
    cgFetch<{ prices: [number, number][] }>(`/coins/${encodeURIComponent(id)}/market_chart`, {
      vs_currency: "usd",
      days: "7",
    }),
  ]);
  return { coin, chart7: chart.prices };
}

export async function groundedAnswer(message: string): Promise<AgentResult> {
  const q = message.trim();
  const toks = tokens(q);
  const { intent, words } = detectIntent(q, toks);

  if (intent === "help") {
    return {
      intent,
      answer:
        "Hi, I'm Shares AI. I answer crypto market questions with live CoinGecko data — no guesses, no predictions. Try asking about a coin's price, top gainers, trending coins, a comparison, or the market overview.",
      chips: [],
      followups: ["How is Solana performing?", "Top gainers today", "Compare BTC and SOL", "What is trending?"],
    };
  }

  if (intent === "overview") {
    const [globalRes, coins] = await Promise.all([
      cgFetch<{ data: GlobalData }>("/global"),
      fetchMarkets(undefined, 5),
    ]);
    const g = globalRes.data;
    const sol = coins.find((c) => c.id === "solana");
    const btc = coins.find((c) => c.id === "bitcoin");
    return {
      intent,
      answer: `Market overview (live, CoinGecko): total market cap ${fmtUsd(g.total_market_cap?.usd)}, 24h volume ${fmtUsd(g.total_volume?.usd)}, BTC dominance ${(g.market_cap_percentage?.btc ?? 0).toFixed(1)}%. ${btc ? `Bitcoin is ${fmtPrice(btc.current_price)} (${fmtPct(btc.price_change_percentage_24h)} in 24h).` : ""} ${sol ? `Solana is ${fmtPrice(sol.current_price)} (${fmtPct(sol.price_change_percentage_24h)} in 24h).` : ""}`,
      chips: [
        { label: "Total market cap", value: fmtUsd(g.total_market_cap?.usd) },
        { label: "24h volume", value: fmtUsd(g.total_volume?.usd) },
        { label: "BTC dominance", value: `${(g.market_cap_percentage?.btc ?? 0).toFixed(1)}%` },
        ...(sol
          ? [{ label: "SOL price", value: fmtPrice(sol.current_price), tone: (sol.price_change_percentage_24h ?? 0) >= 0 ? ("up" as const) : ("down" as const) }]
          : []),
      ],
      coins: coins.map((c) => ({ id: c.id, name: c.name, symbol: c.symbol })),
      followups: ["Top gainers today", "What is trending?", "How is Solana performing?"],
    };
  }

  if (intent === "trending") {
    const r = await cgFetch<{ coins: TrendingCoin[] }>("/search/trending");
    const top = r.coins.slice(0, 7);
    const names = top.map((t, i) => `${i + 1}. ${t.item.name} (${t.item.symbol.toUpperCase()})`).join(", ");
    return {
      intent,
      answer: `Trending searches on CoinGecko right now: ${names}. These are the coins people are searching for most — not a recommendation. Tap any coin to see its live price and chart.`,
      chips: top.slice(0, 4).map((t) => ({ label: t.item.name, value: `#${t.item.market_cap_rank ?? "—"}` })),
      coins: top.map((t) => ({ id: t.item.id, name: t.item.name, symbol: t.item.symbol })),
      followups: ["Top gainers today", "How is Solana performing?", "Market overview"],
    };
  }

  if (intent === "gainers" || intent === "losers") {
    const coins = await fetchMarkets(undefined, 100);
    const sorted = [...coins].sort(
      (a, b) => (b.price_change_percentage_24h ?? 0) - (a.price_change_percentage_24h ?? 0)
    );
    const top = intent === "gainers" ? sorted.slice(0, 5) : sorted.slice(-5).reverse();
    const label = intent === "gainers" ? "Top gainers (24h)" : "Top losers (24h)";
    const list = top.map((c) => `${c.name} (${c.symbol.toUpperCase()}) ${fmtPct(c.price_change_percentage_24h)} at ${fmtPrice(c.current_price)}`).join("; ");
    return {
      intent,
      answer: `${label} among the top 100 coins by market cap: ${list}. Past moves are not a signal for what happens next — this is live data only, not financial advice.`,
      chips: top.map((c) => ({
        label: `${c.name} (${c.symbol.toUpperCase()})`,
        value: fmtPct(c.price_change_percentage_24h),
        tone: (c.price_change_percentage_24h ?? 0) >= 0 ? ("up" as const) : ("down" as const),
      })),
      coins: top.map((c) => ({ id: c.id, name: c.name, symbol: c.symbol })),
      followups: ["What is trending?", "Compare BTC and SOL", "Market overview"],
    };
  }

  if (intent === "pools") {
    if (!hasProKey()) {
      return {
        intent,
        answer:
          "Solana trending pools and the megafilter screener need a CoinGecko Pro / Analyst API key. Add your key in the Submit tab — it is validated in memory and never stored in the browser. With the key, I can show live trending DEX pools, volume, liquidity and 24h change.",
        chips: [],
        followups: ["What is trending?", "Top gainers today", "How is Solana performing?"],
      };
    }
    const [trendingRes, screenedRes] = await Promise.all([
      cgFetch<{ data: Pool[] }>("/onchain/networks/solana/trending_pools", { include: "base_token,quote_token", duration: "24h" }),
      cgFetch<{ data: Pool[] }>("/onchain/pools/megafilter", { networks: "solana" }),
    ]);
    const top = trendingRes.data.slice(0, 5);
    const list = top
      .map((p) => {
        const a = p.attributes ?? {};
        return `${a.name ?? p.id} (${fmtPrice(a.base_token_price_usd ? parseFloat(a.base_token_price_usd) : null)}, ${fmtPct(a.price_change_percentage?.h24 ? parseFloat(a.price_change_percentage.h24) : null)} 24h)`;
      })
      .join("; ");
    return {
      intent,
      answer: `Trending Solana DEX pools (live, CoinGecko onchain): ${list}. The megafilter screener returned ${screenedRes.data.length} screened pools.`,
      chips: top.slice(0, 4).map((p) => {
        const a = p.attributes ?? {};
        const ch = a.price_change_percentage?.h24 ? parseFloat(a.price_change_percentage.h24) : null;
        return {
          label: a.name ?? p.id,
          value: fmtPct(ch),
          tone: (ch ?? 0) >= 0 ? ("up" as const) : ("down" as const),
        };
      }),
      followups: ["Top gainers today", "What is trending?", "How is Solana performing?"],
    };
  }

  if (intent === "compare") {
    const ids: string[] = [];
    for (const w of words) {
      const id = await resolveCoinId(w);
      if (id && !ids.includes(id)) ids.push(id);
      if (ids.length === 2) break;
    }
    if (ids.length < 2) {
      return {
        intent,
        answer: "I need two coins to compare — for example 'Compare BTC and SOL' or 'ETH vs SOL'. Which two coins should I compare?",
        chips: [],
        followups: ["Compare BTC and SOL", "Compare ETH and SOL", "Top gainers today"],
      };
    }
    const coins = await fetchMarkets(ids, 2);
    const [a, b] = coins;
    if (!a || !b) {
      return { intent, answer: "I could not fetch both coins right now. Please try again.", chips: [], followups: ["Market overview"] };
    }
    const winner =
      (a.price_change_percentage_24h ?? 0) >= (b.price_change_percentage_24h ?? 0) ? a : b;
    return {
      intent,
      answer: `${a.name} vs ${b.name} (live, CoinGecko): ${a.name} is ${fmtPrice(a.current_price)} (${fmtPct(a.price_change_percentage_24h)} 24h, ${fmtPct(a.price_change_percentage_7d_in_currency)} 7d) with a ${fmtUsd(a.market_cap)} market cap. ${b.name} is ${fmtPrice(b.current_price)} (${fmtPct(b.price_change_percentage_24h)} 24h, ${fmtPct(b.price_change_percentage_7d_in_currency)} 7d) with a ${fmtUsd(b.market_cap)} market cap. Over the last 24h, ${winner.name} moved more. This is data, not a recommendation.`,
      chips: [
        { label: `${a.name} price`, value: fmtPrice(a.current_price) },
        { label: `${a.name} 24h`, value: fmtPct(a.price_change_percentage_24h), tone: (a.price_change_percentage_24h ?? 0) >= 0 ? "up" : "down" },
        { label: `${b.name} price`, value: fmtPrice(b.current_price) },
        { label: `${b.name} 24h`, value: fmtPct(b.price_change_percentage_24h), tone: (b.price_change_percentage_24h ?? 0) >= 0 ? "up" : "down" },
      ],
      coins: coins.map((c) => ({ id: c.id, name: c.name, symbol: c.symbol })),
      followups: [`How is ${a.name} performing?`, "Top gainers today", "Market overview"],
    };
  }

  // price / coin detail
  const word = words[0] ?? "solana";
  const id = (await resolveCoinId(word)) ?? "solana";
  const { coin } = await coinDetail(id);
  const md = coin.market_data ?? {};
  const change24h = md.price_change_percentage_24h ?? null;
  const name = coin.name;
  return {
    intent: "price",
    answer: `${name} (${coin.symbol.toUpperCase()}) is ${fmtPrice(md.current_price?.usd)} right now (${fmtPct(change24h)} in the last 24h, ${fmtPct(md.price_change_percentage_7d)} over 7 days, ${fmtPct(md.price_change_percentage_30d)} over 30 days). Market cap ${fmtUsd(md.market_cap?.usd)}, 24h volume ${fmtUsd(md.total_volume?.usd)}, all-time high ${fmtPrice(md.ath?.usd)}. Live from CoinGecko — not financial advice.`,
    chips: [
      { label: "Price", value: fmtPrice(md.current_price?.usd) },
      { label: "24h", value: fmtPct(change24h), tone: (change24h ?? 0) >= 0 ? "up" : "down" },
      { label: "7d", value: fmtPct(md.price_change_percentage_7d), tone: (md.price_change_percentage_7d ?? 0) >= 0 ? "up" : "down" },
      { label: "Market cap", value: fmtUsd(md.market_cap?.usd) },
      { label: "24h volume", value: fmtUsd(md.total_volume?.usd) },
      { label: "ATH", value: fmtPrice(md.ath?.usd) },
    ],
    coins: [{ id: coin.id, name: coin.name, symbol: coin.symbol }],
    followups: ["Top gainers today", "Compare BTC and SOL", "What is trending?"],
  };
}

const OPENROUTER_MODEL = "meta-llama/llama-3.1-8b-instruct:free";

/** Optional LLM pass: grounds the answer in the fetched CoinGecko data.
 *  Returns null when no key is set or the call fails, so the caller can
 *  fall back to the grounded template engine. */
export async function askLLM(message: string, context: AgentResult): Promise<string | null> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        "HTTP-Referer": "https://shares-ai.vercel.app",
        "X-Title": "Shares AI",
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        messages: [
          {
            role: "system",
            content:
              "You are Shares AI, a crypto market assistant. Answer ONLY from the live CoinGecko data provided as context. Never invent numbers, never predict prices, never give financial advice or recommendations. If the data does not cover the question, say so plainly. Keep the answer short, plain, and cite the numbers from the context. End with a one-line note that this is live data, not financial advice.",
          },
          {
            role: "user",
            content: `Question: ${message}\n\nLive CoinGecko data (intent: ${context.intent}):\n${context.answer}\n\nStat chips: ${context.chips.map((c) => `${c.label}: ${c.value}`).join("; ")}`,
          },
        ],
        temperature: 0.2,
        max_tokens: 400,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text || null;
  } catch {
    return null;
  }
}
