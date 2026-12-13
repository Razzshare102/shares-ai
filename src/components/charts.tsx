"use client";

export function Sparkline({ data, positive }: { data: number[]; positive: boolean }) {
  if (!data || data.length < 2) return <span className="muted">—</span>;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 96;
  const h = 28;
  const pts = data
    .map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - min) / range) * (h - 6)).toFixed(1)}`)
    .join(" ");
  return (
    <svg width={w} height={h} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={positive ? "#3fb950" : "#f85149"} strokeWidth="1.5" />
    </svg>
  );
}

export function PriceChart({ prices }: { prices: [number, number][] }) {
  if (!prices || prices.length < 2) return <p className="muted">No chart data.</p>;
  const vals = prices.map((p) => p[1]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const w = 1000;
  const h = 260;
  const pts = prices
    .map((p, i) => `${((i / (prices.length - 1)) * w).toFixed(1)},${(h - 12 - ((p[1] - min) / range) * (h - 24)).toFixed(1)}`)
    .join(" ");
  const up = vals[vals.length - 1] >= vals[0];
  const firstDate = new Date(prices[0][0]).toLocaleDateString();
  const lastDate = new Date(prices[prices.length - 1][0]).toLocaleDateString();
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }} aria-hidden="true">
        <polyline points={pts} fill="none" stroke={up ? "#3fb950" : "#f85149"} strokeWidth="2" />
      </svg>
      <p className="muted small" style={{ display: "flex", justifyContent: "space-between" }}>
        <span>
          {firstDate} — low ${min.toLocaleString(undefined, { maximumFractionDigits: 2 })}
        </span>
        <span>
          {lastDate} — high ${max.toLocaleString(undefined, { maximumFractionDigits: 2 })}
        </span>
      </p>
    </div>
  );
}
