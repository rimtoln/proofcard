// Turns raw data into plain-language checks. These are data readings, not ratings or advice.
// level: "ok" | "warn" | "info"

export function buildChecks({ token, info, mint }) {
  const checks = [];

  if (mint) {
    checks.push(mint.mintAuthority
      ? { id: 'mint', level: 'warn', label: 'Mint authority', value: 'ACTIVE', note: 'more tokens can still be minted' }
      : { id: 'mint', level: 'ok', label: 'Mint authority', value: 'REVOKED', note: 'supply is fixed (read on Solana)' });
    checks.push(mint.freezeAuthority
      ? { id: 'freeze', level: 'warn', label: 'Freeze authority', value: 'ACTIVE', note: 'wallets can be frozen' }
      : { id: 'freeze', level: 'ok', label: 'Freeze authority', value: 'REVOKED', note: 'no one can freeze holders (read on Solana)' });
  }

  if (info?.top10Pct != null) {
    const p = info.top10Pct;
    checks.push({ id: 'top10', level: p >= 50 ? 'warn' : 'ok', label: 'Top 10 holders', value: `${p.toFixed(1)}%`, note: p >= 50 ? 'supply is concentrated' : 'of supply' });
  }

  if (token?.liquidityUsd != null && token?.fdvUsd) {
    const r = (token.liquidityUsd / token.fdvUsd) * 100;
    // DEX liquidity only (CEX order books are not included), so this is informational unless it is extremely thin.
    checks.push({ id: 'liq', level: r < 0.1 ? 'warn' : 'info', label: 'DEX liquidity / FDV', value: `${r < 0.1 ? r.toFixed(3) : r.toFixed(2)}%`, note: r < 0.1 ? 'very thin onchain liquidity' : 'onchain pools only' });
  }

  if (info?.isHoneypot && info.isHoneypot !== 'unknown') {
    checks.push({ id: 'honeypot', level: info.isHoneypot === 'yes' ? 'warn' : 'ok', label: 'Honeypot check', value: info.isHoneypot === 'yes' ? 'FLAGGED' : 'NOT FLAGGED', note: 'CoinGecko onchain' });
  }

  // Cross-check: does CoinGecko's authority field agree with what Solana says?
  if (mint && info?.cgMintAuthority) {
    const cgSaysActive = info.cgMintAuthority === 'yes';
    const rpcSaysActive = !!mint.mintAuthority;
    if (cgSaysActive !== rpcSaysActive) checks.push({ id: 'xcheck', level: 'info', label: 'Cross-check', value: 'MISMATCH', note: 'indexer and chain disagree on mint authority' });
  }

  return checks;
}
