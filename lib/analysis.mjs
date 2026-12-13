// Descriptive analysis of what already happened (no forecasts) + a data-confidence check.
// Everything here is computed from the CoinGecko onchain data and the Solana mint read.

const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const median = (a) => { const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const std = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };

/** Market regime over the candle window: trend / range / volatile, with the numbers behind it. */
export function regime(ohlcv) {
  if (!ohlcv || ohlcv.length < 8) return null;
  const c = ohlcv.map((k) => k.c);
  const rets = c.slice(1).map((x, i) => Math.log(x / c[i]));
  const volDaily = std(rets) * Math.sqrt(6) * 100; // 6 x 4h candles per day
  const net = (c.at(-1) / ohlcv[0].o - 1) * 100;
  const path = rets.reduce((s, r) => s + Math.abs(r), 0);
  const efficiency = path ? Math.abs(Math.log(c.at(-1) / ohlcv[0].o)) / path : 0; // 1 = straight line, 0 = pure chop
  let label;
  if (efficiency >= 0.3 && Math.abs(net) >= 5) label = net > 0 ? 'UPTREND' : 'DOWNTREND';
  else if (volDaily >= 8) label = 'VOLATILE';
  else label = 'RANGE';
  return { label, netPct: net, volDailyPct: volDaily, efficiency };
}

/** Candles whose volume is >= 3x the median candle volume. */
export function volumeSpikes(ohlcv, k = 3) {
  if (!ohlcv || ohlcv.length < 8) return [];
  const med = median(ohlcv.map((x) => x.v)) || 0;
  if (!med) return [];
  return ohlcv
    .map((x) => ({ t: x.t, ratio: x.v / med, movePct: (x.c / x.o - 1) * 100 }))
    .filter((x) => x.ratio >= k)
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 3);
}

/** 24h buys vs sells summed over the top pools. */
export function flow(pools) {
  let buys = 0, sells = 0, n = 0;
  for (const p of pools || []) { if (p.txns24h) { buys += p.txns24h.buys || 0; sells += p.txns24h.sells || 0; n++; } }
  if (!n || buys + sells === 0) return null;
  return { buys, sells, buyShare: (buys / (buys + sells)) * 100, pools: n };
}

/** How much of the top-pool liquidity sits in the single largest pool. */
export function liquiditySpread(pools) {
  const r = (pools || []).map((p) => p.reserveUsd || 0).filter((x) => x > 0);
  if (!r.length) return null;
  const total = r.reduce((s, x) => s + x, 0);
  return { largestPct: (Math.max(...r) / total) * 100, pools: r.length };
}

/** Data confidence: do independent sources agree, and how fresh is it? */
export function confidence({ token, info, mint, ohlcv }, now = Date.now()) {
  const items = [];
  let score = 0, max = 0;

  // 1) price agreement across pools (reserve-weighted deviation from CoinGecko's token price)
  const pp = (token.pools || []).filter((p) => p.priceUsd && p.reserveUsd);
  if (token.priceUsd && pp.length >= 2) {
    const devs = pp.map((p) => Math.abs(p.priceUsd / token.priceUsd - 1) * 100);
    const maxDev = Math.max(...devs);
    max += 2; score += maxDev < 1 ? 2 : maxDev < 3 ? 1 : 0;
    items.push({ id: 'price', ok: maxDev < 3, label: `price agrees across ${pp.length} pools`, value: `±${maxDev < 0.1 ? maxDev.toFixed(2) : maxDev.toFixed(1)}%` });
  } else {
    max += 2;
    items.push({ id: 'price', ok: false, label: 'price from a single pool', value: 'no cross-check' });
  }

  // 2) authorities: CoinGecko vs the chain
  if (mint && info?.cgMintAuthority && info?.cgFreezeAuthority) {
    const m = (info.cgMintAuthority === 'yes') === !!mint.mintAuthority;
    const f = (info.cgFreezeAuthority === 'yes') === !!mint.freezeAuthority;
    max += 2; score += (m ? 1 : 0) + (f ? 1 : 0);
    items.push({ id: 'auth', ok: m && f, label: 'authorities: CoinGecko vs Solana', value: m && f ? 'match' : 'MISMATCH' });
  } else if (mint) {
    max += 2; score += 1;
    items.push({ id: 'auth', ok: true, label: 'authorities read on Solana', value: 'chain only' });
  }

  // 3) freshness: holders data age and last candle age
  const ages = [];
  if (info?.holdersUpdated) ages.push((now - Date.parse(info.holdersUpdated)) / 60000);
  if (ohlcv?.length) ages.push(Math.max(0, (now / 1000 - (ohlcv.at(-1).t + 4 * 3600)) / 60)); // minutes since the last 4h candle closed (0 while it is still open)
  if (ages.length) {
    const worst = Math.max(...ages);
    max += 2; score += worst < 6 * 60 ? 2 : worst < 24 * 60 ? 1 : 0;
    items.push({ id: 'fresh', ok: worst < 24 * 60, label: 'oldest data point', value: worst < 60 ? `${Math.round(worst)} min` : `${(worst / 60).toFixed(1)} h` });
  }

  const ratio = max ? score / max : 0;
  const level = ratio >= 0.8 ? 'HIGH' : ratio >= 0.5 ? 'MEDIUM' : 'LOW';
  return { level, score, max, items };
}

export function analyze(data) {
  return {
    regime: regime(data.ohlcv),
    spikes: volumeSpikes(data.ohlcv),
    flow: flow(data.token.pools),
    liquidity: liquiditySpread(data.token.pools),
    confidence: confidence(data),
  };
}
