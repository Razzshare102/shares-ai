"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fmtPct, fmtPrice, fmtUsd, type MarketCoin, type Pool, type TrendingCoin } from "@/lib/coingecko";
import { PriceChart, Sparkline } from "./charts";

type Overview = {
  global: {
    total_market_cap: Record<string, number>;
    total_volume: Record<string, number>;
    market_cap_percentage: Record<string, number>;
  };
  coins: MarketCoin[];
  trending: TrendingCoin[];
  sol: { price: number | null; change24h: number | null; source: string };
  hasKey: boolean;
};

type CoinDetailData = {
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
    circulating_supply?: number;
    ath?: { usd?: number };
    atl?: { usd?: number };
  };
  description?: { en?: string };
};

const WATCH_KEY = "shares-ai-watchlist";
const RANGES = [
  { label: "7D", days: "7" },
  { label: "30D", days: "30" },
  { label: "90D", days: "90" },
];

function loadWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(WATCH_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export default function MarketsTab({
  onGoSubmit,
  selected,
  onSelect,
}: {
  onGoSubmit: () => void;
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ id: string; name: string; symbol: string; thumb: string }[]>([]);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [gainers, setGainers] = useState<MarketCoin[]>([]);
  const [losers, setLosers] = useState<MarketCoin[]>([]);
  const [pools, setPools] = useState<{
    locked: boolean;
    trending?: Pool[];
    screened?: Pool[];
    message?: string;
    error?: string;
  } | null>(null);

  useEffect(() => {
    setWatchlist(loadWatchlist());
    fetch("/api/overview")
      .then((r) => r.json())
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setData(j as Overview);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
    fetch("/api/gainers")
      .then((r) => r.json())
      .then((j) => {
        setGainers(j.gainers ?? []);
        setLosers(j.losers ?? []);
      })
      .catch(() => undefined);
    fetch("/api/pools")
      .then((r) => r.json())
      .then((j) => setPools(j))
      .catch(() => setPools(null));
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then((j) => setResults(j.coins ?? []))
        .catch(() => setResults([]));
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const toggleWatch = useCallback((id: string) => {
    setWatchlist((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(WATCH_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, []);

  const watchedCoins = useMemo(
    () => (data?.coins ?? []).filter((c) => watchlist.includes(c.id)),
    [data, watchlist]
  );

  if (loading) return <p className="muted">$ loading markets…</p>;
  if (error || !data)
    return (
      <div className="card">
        <p className="error">Failed to load markets: {error ?? "unknown"}</p>
        <button className="btn ghost" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    );

  if (selected) {
    return (
      <CoinDetail
        id={selected}
        onBack={() => onSelect(null)}
        isWatched={watchlist.includes(selected)}
        onToggleWatch={() => toggleWatch(selected)}
      />
    );
  }

  const g = data.global;
  return (
    <div>
      <div className="stat-grid" style={{ marginBottom: 16 }}>
        <div className="stat">
          <div className="label">Total market cap</div>
          <div className="value">{fmtUsd(g.total_market_cap?.usd)}</div>
        </div>
        <div className="stat">
          <div className="label">24h volume</div>
          <div className="value">{fmtUsd(g.total_volume?.usd)}</div>
        </div>
        <div className="stat">
          <div className="label">BTC dominance</div>
          <div className="value">{(g.market_cap_percentage?.btc ?? 0).toFixed(1)}%</div>
        </div>
        <div className="stat">
          <div className="label">SOL price</div>
          <div className="value">{data.sol.price ? fmtPrice(data.sol.price) : "—"}</div>
          <div className={`sub ${(data.sol.change24h ?? 0) >= 0 ? "up" : "down"}`}>
            24h {fmtPct(data.sol.change24h)} · via{" "}
            {data.sol.source === "onchain" ? "CoinGecko onchain" : "CoinGecko"}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>$ trending now</h2>
          <div className="trend-list">
            {data.trending.slice(0, 7).map((t, i) => (
              <div key={t.item.id} className="trend-item" onClick={() => onSelect(t.item.id)}>
                <span className="rank">{i + 1}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.item.thumb} alt="" />
                <span>
                  {t.item.name} <span className="muted">{t.item.symbol.toUpperCase()}</span>
                </span>
                <span className="spacer" />
                <span className="muted small">#{t.item.market_cap_rank ?? "—"}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h2>$ search</h2>
          <input
            type="text"
            placeholder="Search a coin… (e.g. pepe, bonk, jito)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {results.length > 0 && (
            <div className="trend-list" style={{ marginTop: 10 }}>
              {results.map((r) => (
                <div
                  key={r.id}
                  className="trend-item"
                  onClick={() => {
                    onSelect(r.id);
                    setQuery("");
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.thumb} alt="" />
                  <span>
                    {r.name} <span className="muted">{r.symbol.toUpperCase()}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
          <p className="muted small" style={{ marginTop: 10 }}>
            Tip: ask Shares AI in the Agent tab — “How is Solana performing?” or “Compare BTC and SOL”.
          </p>
        </div>
      </div>

      {watchedCoins.length > 0 && (
        <div className="card">
          <h2>$ your watchlist</h2>
          <table className="coins">
            <tbody>
              {watchedCoins.map((c) => (
                <CoinRow key={c.id} coin={c} watched onSelect={() => onSelect(c.id)} onToggleWatch={() => toggleWatch(c.id)} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h2>$ top 20 by market cap</h2>
        <div style={{ overflowX: "auto" }}>
          <table className="coins">
            <thead>
              <tr>
                <th>#</th>
                <th>Coin</th>
                <th className="num">Price</th>
                <th className="num">24h</th>
                <th>Last 7 days</th>
                <th className="num">Market cap</th>
                <th className="num">Volume 24h</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.coins.map((c) => (
                <CoinRow key={c.id} coin={c} watched={watchlist.includes(c.id)} onSelect={() => onSelect(c.id)} onToggleWatch={() => toggleWatch(c.id)} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">Data: CoinGecko · refreshes every ~2 min</p>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>$ top gainers · 24h</h2>
          {gainers.length === 0 ? (
            <p className="muted">$ loading…</p>
          ) : (
            <div className="trend-list">
              {gainers.slice(0, 5).map((c) => (
                <div key={c.id} className="trend-item" onClick={() => onSelect(c.id)}>
                  <span>
                    {c.name} <span className="muted">{c.symbol.toUpperCase()}</span>
                  </span>
                  <span className="spacer" />
                  <span className="up">{fmtPct(c.price_change_percentage_24h)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <h2>$ top losers · 24h</h2>
          {losers.length === 0 ? (
            <p className="muted">$ loading…</p>
          ) : (
            <div className="trend-list">
              {losers.slice(0, 5).map((c) => (
                <div key={c.id} className="trend-item" onClick={() => onSelect(c.id)}>
                  <span>
                    {c.name} <span className="muted">{c.symbol.toUpperCase()}</span>
                  </span>
                  <span className="spacer" />
                  <span className="down">{fmtPct(c.price_change_percentage_24h)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h2>$ solana pools</h2>
        {!pools && <p className="muted">$ loading pools…</p>}
        {pools?.locked && (
          <div className="locked">
            <div className="big">🔒 pools locked</div>
            <p>Trending Solana pools and the megafilter screener need a CoinGecko Pro API key.</p>
            <button className="btn" onClick={onGoSubmit}>
              Add your API key →
            </button>
          </div>
        )}
        {pools?.error && <p className="error">{pools.error}</p>}
        {pools && !pools.locked && (
          <div>
            <h3>Trending pools (24h)</h3>
            <PoolTable pools={pools.trending ?? []} />
            <h3 style={{ marginTop: 16 }}>Megafilter — screened pools</h3>
            <PoolTable pools={pools.screened ?? []} />
          </div>
        )}
      </div>
    </div>
  );
}

function CoinRow({
  coin,
  watched,
  onSelect,
  onToggleWatch,
}: {
  coin: MarketCoin;
  watched: boolean;
  onSelect: () => void;
  onToggleWatch: () => void;
}) {
  const change = coin.price_change_percentage_24h ?? 0;
  return (
    <tr className="row" onClick={onSelect}>
      <td className="muted">{coin.market_cap_rank}</td>
      <td>
        <div className="coin-cell">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coin.image} alt="" />
          <span>
            {coin.name} <span className="sym">{coin.symbol}</span>
          </span>
        </div>
      </td>
      <td className="num">{fmtPrice(coin.current_price)}</td>
      <td className={`num ${change >= 0 ? "up" : "down"}`}>{fmtPct(change)}</td>
      <td>
        <Sparkline data={coin.sparkline_in_7d?.price ?? []} positive={change >= 0} />
      </td>
      <td className="num">{fmtUsd(coin.market_cap)}</td>
      <td className="num">{fmtUsd(coin.total_volume)}</td>
      <td>
        <button
          className={`star ${watched ? "on" : ""}`}
          title={watched ? "Remove from watchlist" : "Add to watchlist"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWatch();
          }}
        >
          {watched ? "★" : "☆"}
        </button>
      </td>
    </tr>
  );
}

function PoolTable({ pools }: { pools: Pool[] }) {
  if (pools.length === 0) return <p className="muted">No pools returned.</p>;
  return (
    <div style={{ overflowX: "auto" }}>
      <table className="coins">
        <thead>
          <tr>
            <th>Pool</th>
            <th className="num">Price (USD)</th>
            <th className="num">24h change</th>
            <th className="num">Volume 24h</th>
            <th className="num">Liquidity</th>
          </tr>
        </thead>
        <tbody>
          {pools.slice(0, 10).map((p) => {
            const a = p.attributes ?? {};
            const change = parseFloat(a.price_change_percentage?.h24 ?? "NaN");
            return (
              <tr key={p.id}>
                <td>{a.name ?? p.id}</td>
                <td className="num">{a.base_token_price_usd ? fmtPrice(parseFloat(a.base_token_price_usd)) : "—"}</td>
                <td className={`num ${Number.isNaN(change) ? "" : change >= 0 ? "up" : "down"}`}>
                  {Number.isNaN(change) ? "—" : fmtPct(change)}
                </td>
                <td className="num">{fmtUsd(parseFloat(a.volume_usd?.h24 ?? "NaN"))}</td>
                <td className="num">{fmtUsd(parseFloat(a.reserve_in_usd ?? "NaN"))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CoinDetail({
  id,
  onBack,
  isWatched,
  onToggleWatch,
}: {
  id: string;
  onBack: () => void;
  isWatched: boolean;
  onToggleWatch: () => void;
}) {
  const [detail, setDetail] = useState<CoinDetailData | null>(null);
  const [prices, setPrices] = useState<[number, number][]>([]);
  const [days, setDays] = useState("7");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/coin?id=${encodeURIComponent(id)}&days=${days}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setDetail(j.coin as CoinDetailData);
        setPrices(j.chart.prices as [number, number][]);
        setError(null);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, days]);

  const md = detail?.market_data;
  const change = md?.price_change_percentage_24h ?? 0;

  return (
    <div>
      <button className="btn ghost" onClick={onBack}>
        ← back to markets
      </button>
      {loading && (
        <p className="muted" style={{ marginTop: 16 }}>
          $ loading…
        </p>
      )}
      {error && <p className="error">{error}</p>}
      {detail && (
        <div style={{ marginTop: 16 }}>
          <div className="card">
            <div className="row-flex">
              {detail.image?.large && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={detail.image.large} alt="" width={40} height={40} style={{ borderRadius: "50%" }} />
              )}
              <h2 style={{ margin: 0 }}>
                {detail.name} <span className="muted">{detail.symbol.toUpperCase()}</span>
              </h2>
              <span className="spacer" />
              <button className={`star ${isWatched ? "on" : ""}`} onClick={onToggleWatch} title="Toggle watchlist">
                {isWatched ? "★ watched" : "☆ watch"}
              </button>
            </div>
            <p style={{ fontSize: 28, margin: "12px 0 0", fontWeight: 700 }}>
              {fmtPrice(md?.current_price?.usd)}{" "}
              <span className={change >= 0 ? "up" : "down"} style={{ fontSize: 16 }}>
                {fmtPct(change)} (24h)
              </span>
            </p>
            <div className="range-btns">
              {RANGES.map((r) => (
                <button key={r.days} className={days === r.days ? "active" : ""} onClick={() => setDays(r.days)}>
                  {r.label}
                </button>
              ))}
            </div>
            <PriceChart prices={prices} />
          </div>
          <div className="stat-grid" style={{ marginBottom: 16 }}>
            <div className="stat">
              <div className="label">Market cap</div>
              <div className="value">{fmtUsd(md?.market_cap?.usd)}</div>
            </div>
            <div className="stat">
              <div className="label">Volume 24h</div>
              <div className="value">{fmtUsd(md?.total_volume?.usd)}</div>
            </div>
            <div className="stat">
              <div className="label">24h high / low</div>
              <div className="value" style={{ fontSize: 16 }}>
                {fmtPrice(md?.high_24h?.usd)} / {fmtPrice(md?.low_24h?.usd)}
              </div>
            </div>
            <div className="stat">
              <div className="label">ATH / ATL</div>
              <div className="value" style={{ fontSize: 16 }}>
                {fmtPrice(md?.ath?.usd)} / {fmtPrice(md?.atl?.usd)}
              </div>
            </div>
            <div className="stat">
              <div className="label">7d change</div>
              <div className="value" style={{ fontSize: 16 }}>
                {fmtPct(md?.price_change_percentage_7d)}
              </div>
            </div>
            <div className="stat">
              <div className="label">30d change</div>
              <div className="value" style={{ fontSize: 16 }}>
                {fmtPct(md?.price_change_percentage_30d)}
              </div>
            </div>
          </div>
          {detail.description?.en && (
            <div className="card">
              <h2>$ about</h2>
              <p className="muted">{detail.description.en.replace(/<[^>]*>/g, "").slice(0, 600)}…</p>
              <p className="small muted">Source: CoinGecko</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
