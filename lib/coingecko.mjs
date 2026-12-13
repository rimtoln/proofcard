// CoinGecko onchain API client (Solana). Uses the Pro API (Analyst plan from the hackathon).
// Docs: https://docs.coingecko.com/reference/endpoint-overview
import { readFileSync } from 'node:fs';

const NETWORK = 'solana';

function baseUrl() {
  // Pro keys (Analyst plan) use pro-api; a Demo key can be used with CG_PLAN=demo.
  return process.env.CG_PLAN === 'demo'
    ? 'https://api.coingecko.com/api/v3'
    : 'https://pro-api.coingecko.com/api/v3';
}

function headers() {
  const key = process.env.CG_API_KEY;
  if (!key) throw new Error('CG_API_KEY is missing. Put it in your .env file (never commit it).');
  return process.env.CG_PLAN === 'demo'
    ? { accept: 'application/json', 'x-cg-demo-api-key': key }
    : { accept: 'application/json', 'x-cg-pro-api-key': key };
}

const fixture = (name) => JSON.parse(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8'));

async function cg(path) {
  if (process.env.MOCK === '1') {
    if (path.includes('/info')) return fixture('token_info');
    if (path.includes('/ohlcv/')) return fixture('ohlcv');
    return fixture('token');
  }
  const res = await fetch(baseUrl() + path, { headers: headers() });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`CoinGecko ${res.status} on ${path.split('?')[0]}: ${body.slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

const num = (x) => (x === null || x === undefined || x === '' ? null : Number(x));

/** Token market data + top pools */
export async function getToken(address) {
  const j = await cg(`/onchain/networks/${NETWORK}/tokens/${address}?include=top_pools`);
  const a = j.data.attributes;
  const self = `${NETWORK}_${a.address}`;
  const pools = (j.included || []).filter((x) => x.type === 'pool').map((p) => ({
    address: p.attributes.address,
    // price of OUR token in this pool (it can be the base or the quote side)
    priceUsd: p.relationships?.quote_token?.data?.id === self && p.relationships?.base_token?.data?.id !== self
      ? num(p.attributes.quote_token_price_usd) : num(p.attributes.base_token_price_usd),
    name: p.attributes.name,
    dex: p.relationships?.dex?.data?.id ?? null,
    reserveUsd: num(p.attributes.reserve_in_usd),
    volume24h: num(p.attributes.volume_usd?.h24),
    change24h: num(p.attributes.price_change_percentage?.h24),
    txns24h: p.attributes.transactions?.h24 ?? null,
  }));
  return {
    address: a.address,
    name: a.name,
    symbol: a.symbol,
    decimals: a.decimals,
    image: a.image_url && a.image_url !== 'missing.png' ? a.image_url : null,
    priceUsd: num(a.price_usd),
    fdvUsd: num(a.fdv_usd),
    marketCapUsd: num(a.market_cap_usd),
    liquidityUsd: num(a.total_reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    supply: num(a.normalized_total_supply),
    pools,
  };
}

/** Token info: holders, distribution, authorities as reported by CoinGecko, GT score */
export async function getTokenInfo(address) {
  const j = await cg(`/onchain/networks/${NETWORK}/tokens/${address}/info`);
  const a = j.data.attributes;
  const d = a.holders?.distribution_percentage || {};
  return {
    holders: num(a.holders?.count),
    top10Pct: num(d.top_10),
    top11to20Pct: num(d['11_20']),
    top21to40Pct: num(d['21_40']),
    restPct: num(d.rest),
    holdersUpdated: a.holders?.last_updated ?? null,
    cgMintAuthority: a.mint_authority ?? null, // "yes" | "no" | null
    cgFreezeAuthority: a.freeze_authority ?? null,
    isHoneypot: a.is_honeypot ?? null, // "yes" | "no" | "unknown"
    gtScore: num(a.gt_score),
    gtVerified: a.gt_verified ?? null,
    twitter: a.twitter_handle ?? null,
  };
}

/** 7 days of 4h candles for the token (aggregated across pools). Analyst plan endpoint. */
export async function getOhlcv(address) {
  const j = await cg(`/onchain/networks/${NETWORK}/tokens/${address}/ohlcv/hour?aggregate=4&limit=42&currency=usd`);
  const list = j.data?.attributes?.ohlcv_list || [];
  // API returns newest first -> make it oldest first
  return list.map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v })).sort((x, y) => x.t - y.t);
}
