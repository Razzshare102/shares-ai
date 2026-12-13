const PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const PUBLIC_BASE = "https://api.coingecko.com/api/v3";

export function hasProKey(): boolean {
  return Boolean(process.env.COINGECKO_API_KEY);
}

/** Server-side CoinGecko fetch. With a key it uses the Pro API, otherwise the public API. */
export async function cgFetch<T>(
  path: string,
  params: Record<string, string> = {}
): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  const base = key ? PRO_BASE : PUBLIC_BASE;
  const url = new URL(base + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const headers: Record<string, string> = { Accept: "application/json" };
  if (key) headers["x-cg-pro-api-key"] = key;
  const res = await fetch(url.toString(), {
    headers,
    next: { revalidate: 120 },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`CoinGecko ${res.status}: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

/** Validate a candidate Pro key in memory only. Nothing is stored. */
export async function validateProKey(key: string): Promise<boolean> {
  const res = await fetch(`${PRO_BASE}/ping`, {
    headers: { Accept: "application/json", "x-cg-pro-api-key": key },
    cache: "no-store",
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { gecko_says?: string };
  return data.gecko_says === "(V3) To the Moon!";
}

export type MarketCoin = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  market_cap_rank: number;
  total_volume: number;
  price_change_percentage_24h: number;
  price_change_percentage_7d_in_currency?: number;
  sparkline_in_7d?: { price: number[] };
};

export type GlobalData = {
  total_market_cap: Record<string, number>;
  total_volume: Record<string, number>;
  market_cap_percentage: Record<string, number>;
  active_cryptocurrencies: number;
  markets: number;
};

export type TrendingCoin = {
  item: {
    id: string;
    name: string;
    symbol: string;
    thumb: string;
    market_cap_rank?: number;
    price_btc: number;
  };
};

export type Pool = {
  id: string;
  type: string;
  attributes: {
    name?: string;
    address?: string;
    base_token_price_usd?: string;
    base_token_price_native_currency?: string;
    pool_created_at?: string;
    reserve_in_usd?: string;
    volume_usd?: { h24?: string };
    price_change_percentage?: { h24?: string };
    transactions?: { h24?: { buys?: number; sells?: number } };
  };
};

export function fmtUsd(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  if (Math.abs(n) >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `$${(n / 1e3).toFixed(2)}K`;
  return `$${n.toFixed(digits)}`;
}

export function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const sign = n >= 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

export function fmtPrice(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return `$${n.toLocaleString(undefined, {
    maximumFractionDigits: n < 1 ? 6 : 2,
  })}`;
}

/** Common coin symbols/names to CoinGecko ids, so the agent can resolve
 *  "BTC", "sol", "bitcoin" etc. without an extra search call. */
export const KNOWN_COINS: Record<string, string> = {
  btc: "bitcoin",
  bitcoin: "bitcoin",
  eth: "ethereum",
  ethereum: "ethereum",
  sol: "solana",
  solana: "solana",
  usdt: "tether",
  tether: "tether",
  usdc: "usd-coin",
  bnb: "binancecoin",
  xrp: "ripple",
  ripple: "xrp",
  doge: "dogecoin",
  dogecoin: "dogecoin",
  ada: "cardano",
  cardano: "cardano",
  trx: "tron",
  tron: "tron",
  avax: "avalanche-2",
  avalanche: "avalanche-2",
  link: "chainlink",
  chainlink: "chainlink",
  dot: "polkadot",
  polkadot: "polkadot",
  ltc: "litecoin",
  litecoin: "litecoin",
  near: "near",
  atom: "cosmos",
  cosmos: "cosmos",
  sui: "sui",
  pepe: "pepe",
  bonk: "bonk",
  wif: "dogwifcoin",
  jito: "jito-governance-token",
  jup: "jupiter-exchange-solana",
  ray: "raydium",
  orca: "orca",
  hnt: "helium",
  rndr: "render-token",
  tao: "bittensor",
  ton: "the-open-network",
  shib: "shiba-inu",
  uni: "uniswap",
  aave: "aave",
  mkr: "maker",
  arb: "arbitrum",
  op: "optimism",
  matic: "matic-network",
  polygon: "matic-network",
  kas: "kaspa",
  kaspa: "kaspa",
  inj: "injective-protocol",
  sei: "sei-network",
  apt: "aptos",
  algo: "algorand",
  vet: "vechain",
  fil: "filecoin",
  icp: "internet-computer",
  egld: "elrond-erd-2",
  flow: "flow",
  sand: "the-sandbox",
  mana: "decentraland",
  gala: "gala",
  axs: "axie-infinity",
  chz: "chiliz",
  enj: "enjincoin",
  grt: "the-graph",
  fet: "fetch-ai",
  agix: "singularitynet",
  ocean: "ocean-protocol",
  ldo: "lido-dao",
  crv: "curve-dao-token",
  snx: "synthetix-network-token",
  comp: "compound-governance-token",
  yfi: "yearn-finance",
  sushi: "sushi",
  cake: "pancakeswap-token",
  xlm: "stellar",
  stellar: "stellar",
  hbar: "hedera-hashgraph",
  qnt: "quant-network",
  eos: "eos",
  xtz: "tezos",
  kava: "kava",
  rune: "thorchain",
  celestia: "celestia",
  tia: "celestia",
  blur: "blur",
  pyth: "pyth-network",
  wld: "worldcoin-wld",
  strk: "starknet",
  zec: "zcash",
  dash: "dash",
  etc: "ethereum-classic",
  bch: "bitcoin-cash",
  neo: "neo",
  zil: "zilliqa",
  one: "harmony",
  iotx: "iotex",
  bat: "basic-attention-token",
  zrx: "0x",
  omg: "omisego",
  waves: "waves",
  qtum: "qtum",
  icx: "icon",
  ont: "ontology",
  zilliqa: "zilliqa",
  dgb: "digibyte",
  sc: "siacoin",
  storj: "storj",
  ankr: "ankr",
  ckb: "nervos-network",
  rsr: "reserve-rights-token",
  ren: "republic-protocol",
  lrc: "loopring",
  knc: "kyber-network-crystal",
  band: "band-protocol",
  nmr: "numeraire",
  bal: "balancer",
};
