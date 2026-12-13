// My first CoinGecko API call: token data for a Solana token.
// Usage: node first-call.mjs [token_mint_address]
// The key is read from .env and is never printed.
import { loadEnv } from './lib/env.mjs';
import { getToken } from './lib/coingecko.mjs';

loadEnv();
const address = process.argv[2] || 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'; // JUP
const fmt = (n) => (n == null ? '-' : '$' + Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n));

console.log(`GET /onchain/networks/solana/tokens/${address}?include=top_pools\n`);
const t = await getToken(address);
console.log(`${t.name} (${t.symbol})`);
console.log(`price        $${t.priceUsd}`);
console.log(`market cap   ${fmt(t.marketCapUsd)}`);
console.log(`FDV          ${fmt(t.fdvUsd)}`);
console.log(`liquidity    ${fmt(t.liquidityUsd)}`);
console.log(`24h volume   ${fmt(t.volume24hUsd)}`);
console.log(`top pools    ${t.pools.map((p) => `${p.name} @ ${p.dex}`).join(' | ')}`);
