// ProofCard: real-data cards for Solana tokens.
// Run: node server.mjs   then open http://localhost:8787
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './lib/env.mjs';
import { getToken, getTokenInfo, getOhlcv } from './lib/coingecko.mjs';
import { getMint, isSolanaAddress } from './lib/solana.mjs';
import { buildChecks } from './lib/checks.mjs';
import { analyze } from './lib/analysis.mjs';

loadEnv();
const PORT = Number(process.env.PORT || 8787);
const PUBLIC = fileURLToPath(new URL('./public/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
const IMG_HOSTS = new Set(['coin-images.coingecko.com', 'assets.coingecko.com', 'assets.geckoterminal.com']);

const HOST = process.env.HOST || '127.0.0.1';
// Optional password for a public server: BASIC_AUTH=user:password
const AUTH = process.env.BASIC_AUTH ? 'Basic ' + Buffer.from(process.env.BASIC_AUTH).toString('base64') : null;
// Simple per-IP rate limit for /api/card so nobody burns your API quota.
const RATE = Number(process.env.RATE_PER_MIN || 30);
const GLOBAL = Number(process.env.GLOBAL_PER_MIN || 120); // all visitors together
const hits = new Map(); let all = [];
function limited(ip) {
  const now = Date.now(); const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  all = all.filter((t) => now - t < 60_000);
  if (arr.length >= RATE || all.length >= GLOBAL) return true;
  arr.push(now); all.push(now); hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return false;
}

const cache = new Map(); // address -> { at, data }
const TTL = 30_000;

async function buildCard(address) {
  const hit = cache.get(address);
  if (hit && Date.now() - hit.at < TTL) return hit.data;

  const [token, info, ohlcv, mint] = await Promise.allSettled([getToken(address), getTokenInfo(address), getOhlcv(address), getMint(address)]);
  if (token.status === 'rejected') throw token.reason; // token data is required
  const data = {
    token: token.value,
    info: info.status === 'fulfilled' ? info.value : null,
    ohlcv: ohlcv.status === 'fulfilled' ? ohlcv.value : [],
    mint: mint.status === 'fulfilled' ? mint.value : null,
    errors: [info, ohlcv, mint].filter((r) => r.status === 'rejected').map((r) => String(r.reason?.message || r.reason)),
    fetchedAt: new Date().toISOString(),
  };
  data.checks = buildChecks(data);
  data.analysis = analyze(data);
  const best = [...data.token.pools].sort((a, b) => (b.reserveUsd || 0) - (a.reserveUsd || 0))[0];
  data.change24h = best?.change24h ?? null;
  data.change7d = data.ohlcv.length > 1 ? ((data.ohlcv.at(-1).c / data.ohlcv[0].o) - 1) * 100 : null;
  cache.set(address, { at: Date.now(), data });
  return data;
}

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (AUTH && req.headers.authorization !== AUTH) {
      res.writeHead(401, { 'www-authenticate': 'Basic realm="ProofCard"' });
      return res.end('auth required');
    }

    if (url.pathname === '/api/card') {
      const address = (url.searchParams.get('address') || '').trim();
      if (!isSolanaAddress(address)) return send(res, 400, { error: 'Paste a Solana token mint address' });
      const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      if (limited(ip)) return send(res, 429, { error: 'Too many requests, wait a minute' });
      return send(res, 200, await buildCard(address));
    }

    // Same-origin image proxy so the canvas can be exported as PNG/video.
    if (url.pathname === '/api/img') {
      const src = new URL(url.searchParams.get('url') || '');
      if (src.protocol !== 'https:' || !IMG_HOSTS.has(src.hostname)) return send(res, 400, { error: 'image host not allowed' });
      if (process.env.MOCK === '1') return send(res, 404, { error: 'no images in mock mode' });
      const r = await fetch(src);
      if (!r.ok) return send(res, 502, { error: 'image fetch failed' });
      return send(res, 200, Buffer.from(await r.arrayBuffer()), r.headers.get('content-type') || 'image/png');
    }

    const rel = normalize(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^([/\\])+/, '');
    const file = join(PUBLIC, rel);
    if (!file.startsWith(PUBLIC)) return send(res, 403, 'forbidden', 'text/plain');
    const body = await readFile(file).catch(() => null);
    if (!body) return send(res, 404, 'not found', 'text/plain');
    return send(res, 200, body, TYPES[extname(file)] || 'application/octet-stream');
  } catch (e) {
    const msg = String(e?.message || e);
    send(res, e?.status === 404 ? 404 : 500, { error: msg.includes('404') ? 'Token not found on CoinGecko onchain data' : msg });
  }
}).listen(PORT, HOST, () => {
  console.log(`ProofCard running on http://${HOST}:${PORT}${process.env.MOCK === '1' ? '  (MOCK data)' : ''}${AUTH ? '  (password on)' : ''}`);
});
