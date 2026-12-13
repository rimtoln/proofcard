// Reads the token's mint account straight from Solana (no indexer in between).
// getAccountInfo with jsonParsed returns mintAuthority, freezeAuthority, supply and decimals
// for both SPL Token and Token-2022 mints.

const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

export function isSolanaAddress(s) {
  return typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
}

export async function getMint(address) {
  if (process.env.MOCK === '1') {
    return { program: 'spl-token', mintAuthority: null, freezeAuthority: null, supplyRaw: '6861485326006476', decimals: 6, slot: 389000000 };
  }
  const rpc = process.env.SOLANA_RPC || 'https://api.mainnet-beta.solana.com';
  const res = await fetch(rpc, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getAccountInfo', params: [address, { encoding: 'jsonParsed', commitment: 'confirmed' }] }),
  });
  if (!res.ok) throw new Error(`Solana RPC ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(`Solana RPC: ${j.error.message}`);
  const v = j.result?.value;
  if (!v) throw new Error('Mint account not found on Solana');
  if (v.owner !== TOKEN_PROGRAM && v.owner !== TOKEN_2022) throw new Error('This address is not a token mint');
  const info = v.data?.parsed?.info || {};
  return {
    program: v.owner === TOKEN_2022 ? 'token-2022' : 'spl-token',
    mintAuthority: info.mintAuthority ?? null,
    freezeAuthority: info.freezeAuthority ?? null,
    supplyRaw: info.supply ?? null,
    decimals: info.decimals ?? null,
    slot: j.result?.context?.slot ?? null,
  };
}
