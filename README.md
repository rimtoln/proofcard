# ProofCard

Real-data cards for Solana tokens. Paste a token mint address and get a ready-to-post 16:9 card (PNG) or a 7-second animated video (MP4) with price, a 7-day chart, market data, holders, and plain checks.

Built for the CoinGecko × Superteam **Long Tail** hackathon (December 2026), track **Analytics, Data & Media**.

## Why

Crypto creators post about tokens every day, usually with a cropped exchange screenshot. Nobody can tell where the numbers came from or when they were taken, and red flags such as an active mint authority never show up. ProofCard puts the sourced data and the basic checks on one card with a timestamp.

## What data it uses

CoinGecko API (onchain, network `solana`):

| Endpoint | Used for |
|---|---|
| `/onchain/networks/solana/tokens/{address}?include=top_pools` | price, market cap, FDV, DEX liquidity, 24h volume, top pools, 24h change |
| `/onchain/networks/solana/tokens/{address}/info` | holder count, top-10 holder share, honeypot flag, CoinGecko's mint/freeze fields |
| `/onchain/networks/solana/tokens/{address}/ohlcv/hour?aggregate=4&limit=42` | 7 days of 4h candles for the chart |

Solana RPC:

| Call | Used for |
|---|---|
| `getAccountInfo` (jsonParsed) on the mint | mint authority, freeze authority, supply, SPL Token vs Token-2022, read directly from the chain |

## Analysis (descriptive, no forecasts)

`lib/analysis.mjs` computes, from the same data:

- **Regime** over 7 days: UPTREND / DOWNTREND (path efficiency ≥ 30% and net move ≥ 5%), VOLATILE (≥ 8% daily volatility) or RANGE
- **Volume spikes**: 4h candles with ≥ 3× the median volume, marked on the chart
- **24h flow**: buys vs sells summed over the top pools
- **Liquidity spread**: share of liquidity in the largest pool

## Data confidence

How much the numbers on the card can be trusted, scored out of 6:

- the token price vs each pool's price (reserve-weighted pools, max deviation)
- mint and freeze authority: CoinGecko's fields vs the mint account on Solana
- freshness: age of the holders snapshot and the latest candle

ProofCard also cross-checks CoinGecko's mint-authority field against the chain and shows a "MISMATCH" check if they disagree.

The checks are data readings, not ratings or advice.

## Run it

Requires Node.js 18 or newer. No npm packages needed.

```bash
cp .env.example .env        # then paste your CoinGecko API key into .env
node first-call.mjs         # first API call, prints token data for JUP
node server.mjs             # open http://localhost:8787
```

- `CG_PLAN=pro` for the Analyst plan given to hackathon builders, `CG_PLAN=demo` for a Demo key (the OHLCV endpoint needs Analyst).
- `SOLANA_RPC` defaults to the public mainnet endpoint; any RPC URL works.
- `MOCK=1 node server.mjs` runs with sample data and no network calls (the mock chart is synthetic).

**Never commit `.env`.** It is in `.gitignore`. The key is only used server-side and is never sent to the browser.

## Deploy on a server (Ubuntu/Debian)

```bash
unzip proofcard.zip && cd proofcard
sudo bash deploy/install.sh                # installs Node 20 if needed, copies to /opt/proofcard, adds a systemd service
sudo nano /opt/proofcard/.env              # CG_API_KEY=..., CG_API_KEY=...
sudo -u proofcard node /opt/proofcard/first-call.mjs   # first API call
sudo systemctl restart proofcard
```

The example config listens on 0.0.0.0:8787. Put nginx in front (`deploy/nginx-proofcard.conf`) and add HTTPS with certbot, or set `HOST=0.0.0.0` to open the port directly. `/api/card` is rate-limited per IP (`RATE_PER_MIN`), with a total cap for all visitors (`GLOBAL_PER_MIN`), and responses are cached for 30 seconds per token. `BASIC_AUTH` is optional if you want a login.

## How it works

```
browser ──/api/card──▶ server.mjs ──▶ CoinGecko onchain API (token, info, ohlcv)
                                  └─▶ Solana RPC (getAccountInfo on the mint)
        ◀── JSON ─────  merged + checks (lib/checks.mjs), cached 30s
canvas draws the card → PNG export or MediaRecorder → MP4/WebM
```

Token logos are proxied through `/api/img` (allow-listed CoinGecko image hosts) so the canvas can be exported.

## Files

- `server.mjs`: HTTP server, API route, image proxy, static files
- `lib/coingecko.mjs`: CoinGecko onchain client
- `lib/solana.mjs`: mint account read via Solana RPC
- `lib/checks.mjs`: turns data into checks
- `public/`: card renderer (canvas), PNG and video export
- `first-call.mjs`: minimal first API call

## License

MIT
