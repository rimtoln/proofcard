// Tiny .env loader (no dependencies). Values already set in the environment win.
import { readFileSync, existsSync } from 'node:fs';

export function loadEnv(path = new URL('../.env', import.meta.url)) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const val = m[2].replace(/^['"]|['"]$/g, '');
    if (process.env[m[1]] === undefined) process.env[m[1]] = val;
  }
}
