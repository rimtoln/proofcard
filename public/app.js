// ProofCard front end: draws a 1920x1080 card on a canvas, exports PNG and a short video.
const $ = (id) => document.getElementById(id);
const cv = $('c');
const ctx = cv.getContext('2d');
const W = 1920, H = 1080;
const COL = { bg: '#0B0D10', panel: '#14171C', line: '#262B33', text: '#EEF1F5', dim: '#8A93A0', ok: '#3CF0A8', warn: '#FFB547', info: '#7AB8FF', down: '#FF7086' };
const SANS = 'Inter, system-ui, sans-serif', MONO = '"IBM Plex Mono", ui-monospace, monospace';

let data = null, logo = null, t0 = 0, raf = 0;
const DURATION = 7; // seconds of animation for the video

// ---------- formatting ----------
const compact = (n) => n == null || !isFinite(n) ? '—' : Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n);
const usd = (n) => n == null || !isFinite(n) ? '—' : '$' + compact(n);
function price(n) {
  if (n == null || !isFinite(n)) return '—';
  if (n >= 1000) return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (n >= 1) return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (n >= 0.0001) return '$' + n.toPrecision(4);
  // tiny prices: show all leading zeros plus 4 significant digits, e.g. $0.000001888
  const zeros = Math.floor(-Math.log10(n));
  return '$' + n.toFixed(Math.min(zeros + 4, 18));
}
const pct = (n) => n == null || !isFinite(n) ? '—' : `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;
const short = (a) => a.slice(0, 4) + '…' + a.slice(-4);
const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const prog = (t, a, d) => ease((t - a) / d);

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function text(s, x, y, { size = 32, weight = 700, color = COL.text, font = SANS, align = 'left', alpha = 1, base = 'alphabetic' } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y); ctx.restore();
}
function chip(x, y, label, color) {
  ctx.save(); ctx.font = `700 26px ${MONO}`; const w = ctx.measureText(label).width + 36;
  rr(x, y, w, 48, 24); ctx.fillStyle = color + '22'; ctx.fill(); ctx.strokeStyle = color + '88'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.fillText(label, x + 18, y + 25); ctx.restore(); return w;
}


// ---------- red glass backdrop ----------
let _bd = null;
function backdrop() {
  if (_bd) return _bd;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const sharp = mk(), soft = mk(); const b = sharp.getContext('2d');
  const V = window.PC_BG || 'aurora';
  const blob = (x, y, r, c, a) => { const g = b.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); b.fillStyle = g; b.fillRect(0, 0, W, H); };
  if (V === 'aurora') {
    const g = b.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1A0710'); g.addColorStop(1, '#07030A'); b.fillStyle = g; b.fillRect(0, 0, W, H);
    blob(W * 0.15, H * 0.1, 900, '196,40,78', 0.45); blob(W * 0.95, H * 0.35, 800, '120,40,140', 0.30); blob(W * 0.55, H * 1.05, 900, '230,70,90', 0.30);
  } else if (V === 'rose') {
    b.fillStyle = '#0B0709'; b.fillRect(0, 0, W, H);
    blob(W * 0.92, H * 0.0, 1000, '214,60,92', 0.40); blob(W * 0.0, H * 1.0, 900, '160,30,60', 0.35);
  } else { // velvet
    const g = b.createRadialGradient(W * 0.5, H * 0.35, 50, W * 0.5, H * 0.5, W * 0.75); g.addColorStop(0, '#3A0B18'); g.addColorStop(0.55, '#1C0510'); g.addColorStop(1, '#09020A'); b.fillStyle = g; b.fillRect(0, 0, W, H);
    blob(W * 0.25, H * 0.2, 700, '225,60,90', 0.22); blob(W * 0.8, H * 0.85, 700, '200,40,80', 0.20);
  }
  const s2 = soft.getContext('2d'); s2.filter = 'blur(40px)'; s2.drawImage(sharp, -60, -60, W + 120, H + 120); s2.filter = 'none';
  _bd = { sharp, soft }; return _bd;
}
// frosted red glass panel: blurred backdrop + tint + light edge
function glass(x, y, w, h, r) {
  const B = backdrop();
  ctx.save(); rr(x, y, w, h, r); ctx.clip();
  ctx.drawImage(B.soft, 0, 0);
  ctx.fillStyle = 'rgba(255,240,244,0.045)'; ctx.fillRect(x, y, w, h);
  const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h); g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(0.5, 'rgba(255,255,255,0.015)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.save(); rr(x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.strokeStyle = 'rgba(255,220,228,0.14)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
}

function draw(t) {
  const d = data; const tk = d.token; const info = d.info || {};
  ctx.clearRect(0, 0, W, H);
  const B = backdrop();
  ctx.drawImage(B.sharp, 0, 0);

  // ---- header ----
  const a1 = prog(t, 0, 0.6);
  ctx.save(); ctx.globalAlpha = a1; ctx.translate(0, (1 - a1) * 20);
  const lx = 80, ly = 70;
  if (logo) { ctx.save(); ctx.beginPath(); ctx.arc(lx + 48, ly + 48, 48, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(logo, lx, ly, 96, 96); ctx.restore(); }
  else { ctx.beginPath(); ctx.arc(lx + 48, ly + 48, 48, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill(); text((tk.symbol || '?').slice(0, 3), lx + 48, ly + 60, { size: 30, align: 'center', color: COL.dim }); }
  text(tk.name || 'Unknown', lx + 124, ly + 48, { size: 50, weight: 800 });
  text(`$${tk.symbol}  ·  ${short(tk.address)}  ·  Solana`, lx + 126, ly + 92, { size: 24, weight: 500, color: COL.dim, font: MONO });
  text('PROOFCARD', W - 80, ly + 40, { size: 24, weight: 800, color: COL.text, align: 'right', font: MONO });
  const when = new Date(d.fetchedAt).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  text(when, W - 80, ly + 78, { size: 22, weight: 500, color: COL.dim, align: 'right', font: MONO });
  ctx.restore();

  // ---- price ----
  const a2 = prog(t, 0.3, 0.7);
  ctx.save(); ctx.globalAlpha = a2;
  text(price(tk.priceUsd), 80, 300, { size: 104, weight: 800 });
  ctx.font = `800 104px ${SANS}`; let cx = 80 + ctx.measureText(price(tk.priceUsd)).width + 36;
  if (d.change24h != null) cx += chip(cx, 232, `24h ${pct(d.change24h)}`, d.change24h >= 0 ? COL.ok : COL.down) + 14;
  if (d.change7d != null) chip(cx, 232, `7d ${pct(d.change7d)}`, d.change7d >= 0 ? COL.ok : COL.down);
  ctx.restore();

  // ---- chart ----
  const cx0 = 80, cy0 = 340, cw = 1100, ch = 390;
  ctx.save(); ctx.globalAlpha = prog(t, 0.4, 0.6); glass(cx0, cy0, cw, ch, 22); ctx.restore();
  const k = d.ohlcv;
  if (k.length > 1) {
    const px = 40, py = 50, iw = cw - px * 2, ih = ch - py * 2 - 60;
    const lo = Math.min(...k.map((c) => c.l)), hi = Math.max(...k.map((c) => c.h)); const span = hi - lo || hi || 1;
    const vmax = Math.max(...k.map((c) => c.v)) || 1;
    const X = (i) => cx0 + px + (i / (k.length - 1)) * iw;
    const Y = (v) => cy0 + py + (1 - (v - lo) / span) * ih;
    const up = k.at(-1).c >= k[0].o; const lc = up ? COL.ok : COL.down;
    const p = prog(t, 0.6, 1.8); const n = Math.max(2, Math.ceil(p * k.length));
    // volume bars
    ctx.save(); ctx.fillStyle = '#ffffff14';
    for (let i = 0; i < n; i++) { const bh = (k[i].v / vmax) * 56; ctx.fillRect(X(i) - 8, cy0 + ch - 30 - bh, 16, bh); }
    ctx.restore();
    // area + line
    ctx.save(); ctx.beginPath(); ctx.moveTo(X(0), Y(k[0].c)); for (let i = 1; i < n; i++) ctx.lineTo(X(i), Y(k[i].c));
    const g = ctx.createLinearGradient(0, cy0 + py, 0, cy0 + py + ih); g.addColorStop(0, lc + '55'); g.addColorStop(1, lc + '00');
    ctx.lineTo(X(n - 1), cy0 + py + ih); ctx.lineTo(X(0), cy0 + py + ih); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.beginPath(); ctx.moveTo(X(0), Y(k[0].c)); for (let i = 1; i < n; i++) ctx.lineTo(X(i), Y(k[i].c));
    ctx.strokeStyle = lc; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(n - 1), Y(k[n - 1].c), 9, 0, Math.PI * 2); ctx.fillStyle = lc; ctx.fill();
    ctx.restore();
    // volume-spike markers (from the analysis)
    const spikes = d.analysis?.spikes || [];
    const labelled = [];
    spikes.forEach((sp, j) => {
      const i = k.findIndex((c) => c.t === sp.t); if (i < 0 || i >= n) return;
      const showLabel = !labelled.some((x) => Math.abs(X(x) - X(i)) < 60); if (showLabel) labelled.push(i);
      const a = prog(t, 2.0 + j * 0.15, 0.3); const bh = (k[i].v / vmax) * 56; const yy = cy0 + ch - 30 - bh - 12;
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = COL.warn; ctx.fillRect(X(i) - 8, cy0 + ch - 30 - bh, 16, bh);
      if (showLabel) text(`×${sp.ratio.toFixed(1)}`, X(i), yy, { size: 18, weight: 700, color: COL.warn, font: MONO, align: 'center' }); ctx.restore();
    });
    text('7D · 4H CANDLES · USD', cx0 + 40, cy0 + 40, { size: 20, weight: 700, color: COL.dim, font: MONO, alpha: prog(t, 0.6, 0.5) });
    text(`H ${price(hi)}   L ${price(lo)}`, cx0 + cw - 40, cy0 + 40, { size: 20, weight: 700, color: COL.dim, font: MONO, align: 'right', alpha: prog(t, 0.6, 0.5) });
  } else {
    text('no chart data', cx0 + cw / 2, cy0 + ch / 2, { size: 26, color: COL.dim, align: 'center', font: MONO });
  }

  // ---- stats ----
  const stats = [
    ['MARKET CAP', usd(tk.marketCapUsd)], ['FDV', usd(tk.fdvUsd)],
    ['DEX LIQUIDITY', usd(tk.liquidityUsd)], ['24H VOLUME', usd(tk.volume24hUsd)],
    ['HOLDERS', info.holders != null ? compact(info.holders) : '—'], ['TOP 10 HOLD', info.top10Pct != null ? info.top10Pct.toFixed(1) + '%' : '—'],
  ];
  const sx = 1220, sy = 340, sw = 300, sh = 118, gap = 18;
  stats.forEach(([l, v], i) => {
    const a = prog(t, 0.8 + i * 0.12, 0.5); const x = sx + (i % 2) * (sw + gap), y = sy + Math.floor(i / 2) * (sh + gap);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 16);
    glass(x, y, sw, sh, 18);
    text(l, x + 26, y + 42, { size: 20, weight: 700, color: COL.dim, font: MONO });
    text(v, x + 26, y + 96, { size: 44, weight: 800 });
    ctx.restore();
  });

  // ---- bottom panels: checks | patterns | data confidence ----
  const an = d.analysis || {};
  const lvlCol = (l) => (l === 'ok' ? COL.ok : l === 'warn' ? COL.warn : COL.info);
  const fmtDay = (ts) => new Date(ts * 1000).toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });
  const panels = [
    { title: 'CHECKS', rows: (d.checks || []).slice(0, 5).map((c) => [c.label.toUpperCase(), c.value, lvlCol(c.level)]) },
    { title: 'PATTERNS · 7D', rows: [
      an.regime && ['REGIME', an.regime.label, an.regime.label === 'VOLATILE' ? COL.warn : COL.text],
      an.regime && ['VOLATILITY', `${an.regime.volDailyPct.toFixed(1)}% / day`, COL.text],
      an.spikes?.length ? ['TOP VOLUME SPIKE', `×${an.spikes[0].ratio.toFixed(1)} · ${fmtDay(an.spikes[0].t)}`, COL.warn] : ['VOLUME SPIKES', 'none ≥ ×3', COL.text],
      an.flow && ['24H BUYS / SELLS', `${an.flow.buyShare.toFixed(0)}% / ${(100 - an.flow.buyShare).toFixed(0)}%`, COL.text],
      an.liquidity && ['LARGEST POOL', `${an.liquidity.largestPct.toFixed(0)}% of liq.`, an.liquidity.largestPct >= 80 ? COL.warn : COL.text],
    ].filter(Boolean) },
    { title: 'DATA CONFIDENCE', badge: an.confidence, rows: (an.confidence?.items || []).map((it) => [it.label.toUpperCase(), it.value, it.ok ? COL.ok : COL.warn]) },
  ];
  const py0 = 760, pw = (W - 160 - 2 * 20) / 3, ph = 240;
  panels.forEach((pn, i) => {
    const a = prog(t, 2.2 + i * 0.35, 0.45); const x = 80 + i * (pw + 20);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 18);
    glass(x, py0, pw, ph, 18);
    text(pn.title, x + 24, py0 + 40, { size: 20, weight: 700, color: COL.dim, font: MONO });
    if (pn.badge) {
      const bc = pn.badge.level === 'HIGH' ? COL.ok : pn.badge.level === 'MEDIUM' ? COL.warn : COL.down;
      text(`${pn.badge.level} ${pn.badge.score}/${pn.badge.max}`, x + pw - 24, py0 + 42, { size: 26, weight: 800, color: bc, align: 'right' });
    }
    pn.rows.forEach(([l, v, col], r) => {
      const ry = py0 + 80 + r * 34; const ra = prog(t, 2.4 + i * 0.35 + r * 0.08, 0.3);
      text(l, x + 24, ry, { size: 17, weight: 700, color: COL.dim, font: MONO, alpha: ra });
      text(v, x + pw - 24, ry + 1, { size: 23, weight: 800, color: col, align: 'right', alpha: ra });
    });
    ctx.restore();
  });

  // ---- footer ----
  const af = prog(t, 3.2, 0.5);
  const src = `Data: CoinGecko API (onchain)${d.mint ? ' · mint & freeze read on Solana RPC' : ''} · snapshot, not financial advice`;
  text(src, 80, 1040, { size: 20, weight: 500, color: COL.dim, font: MONO, alpha: af });
  const handle = ($('handle').value || '').trim();
  if (handle) text(handle.startsWith('@') ? handle : '@' + handle, W - 80, 1040, { size: 26, weight: 800, align: 'right', alpha: af });
}

function play(onDone) {
  cancelAnimationFrame(raf); t0 = performance.now();
  const step = () => { const t = (performance.now() - t0) / 1000; draw(t); if (t < DURATION) raf = requestAnimationFrame(step); else onDone && onDone(); };
  step();
}

function loadLogo(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image(); img.onload = () => resolve(img); img.onerror = () => resolve(null);
    img.src = '/api/img?url=' + encodeURIComponent(url);
  });
}

async function make() {
  const addr = $('addr').value.trim(); if (!addr) return;
  $('status').textContent = 'fetching CoinGecko + Solana…'; $('go').disabled = true;
  try {
    const r = await fetch('/api/card?address=' + encodeURIComponent(addr));
    const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
    await fontsReady; data = j; logo = await loadLogo(j.token.image);
    $('raw').textContent = JSON.stringify(j, null, 2);
    $('explain').innerHTML = explain(j);
    $('status').textContent = `ok · ${j.ohlcv.length} candles · ${j.checks.length} checks · data confidence ${j.analysis?.confidence?.level ?? '-'}` + (j.errors.length ? ` · partial: ${j.errors.join('; ')}` : '');
    ['png', 'vid', 'replay'].forEach((id) => ($(id).disabled = false));
    play();
  } catch (e) { $('status').textContent = 'error: ' + e.message; }
  finally { $('go').disabled = false; }
}

function explain(j) {
  const a = j.analysis || {}; const L = [];
  if (a.regime) L.push(`<b>Regime: ${a.regime.label}.</b> Net move over the window ${pct(a.regime.netPct)}, volatility ${a.regime.volDailyPct.toFixed(1)}% per day, path efficiency ${(a.regime.efficiency * 100).toFixed(0)}% (100% = straight line, 0% = pure chop). Trend needs efficiency ≥ 30% and a move ≥ 5%.`);
  if (a.spikes?.length) L.push(`<b>Volume spikes:</b> ` + a.spikes.map((s) => `×${s.ratio.toFixed(1)} the median candle on ${new Date(s.t * 1000).toUTCString().slice(5, 22)} UTC (price ${pct(s.movePct)} in that candle)`).join('; ') + '.');
  else L.push('<b>Volume spikes:</b> no 4h candle reached 3× the median volume.');
  if (a.flow) L.push(`<b>24h flow:</b> ${a.flow.buys.toLocaleString()} buys vs ${a.flow.sells.toLocaleString()} sells across ${a.flow.pools} top pools.`);
  if (a.liquidity) L.push(`<b>Liquidity spread:</b> the largest pool holds ${a.liquidity.largestPct.toFixed(0)}% of liquidity across ${a.liquidity.pools} top pools.`);
  if (a.confidence) L.push(`<b>Data confidence ${a.confidence.level} (${a.confidence.score}/${a.confidence.max}):</b> ` + a.confidence.items.map((i) => `${i.label} → ${i.value}`).join('; ') + '.');
  L.push('<span style="opacity:.7">This describes what already happened. It is not a forecast and not financial advice.</span>');
  return L.map((x) => `<p>${x}</p>`).join('');
}

function filename(ext) { return `proofcard-${(data?.token?.symbol || 'token').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.${ext}`; }
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

$('go').onclick = make;
$('addr').addEventListener('keydown', (e) => e.key === 'Enter' && make());
$('handle').addEventListener('input', () => data && draw(99));
document.querySelectorAll('.examples a').forEach((a) => (a.onclick = () => { $('addr').value = a.dataset.a; make(); }));
$('replay').onclick = () => play();
$('png').onclick = () => { draw(99); cv.toBlob((b) => download(b, filename('png')), 'image/png'); };
$('vid').onclick = () => {
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mime = types.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
  if (!mime) { $('status').textContent = 'video recording is not supported in this browser'; return; }
  const rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 12_000_000 });
  const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = () => { download(new Blob(chunks, { type: mime }), filename(mime.startsWith('video/mp4') ? 'mp4' : 'webm')); $('status').textContent = 'video saved'; $('vid').disabled = false; };
  $('vid').disabled = true; $('status').textContent = 'recording 7s…';
  rec.start(); play(() => setTimeout(() => rec.stop(), 300));
};

// Load fonts before the first draw so the canvas uses them.
const fontsReady = document.fonts ? Promise.all(['500 20px Inter', '700 20px Inter', '800 40px Inter', '500 20px "IBM Plex Mono"', '700 20px "IBM Plex Mono"'].map((f) => document.fonts.load(f))).catch(() => {}) : Promise.resolve();
const qs = new URLSearchParams(location.search).get('address'); if (qs) { $('addr').value = qs; fontsReady.then(make); }

// Idle screen before the first scan
function idle() {
  ctx.fillStyle = '#050102'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, H * 0.5 - 90, 0, H * 0.5 + 90);
  g.addColorStop(0, 'rgba(224,33,63,0)'); g.addColorStop(0.5, 'rgba(240,40,70,0.75)'); g.addColorStop(1, 'rgba(224,33,63,0)');
  ctx.fillStyle = g; ctx.fillRect(0, H * 0.5 - 90, W, 180);
  ctx.fillStyle = '#F5E6E8'; ctx.font = `700 34px ${MONO}`; ctx.textAlign = 'center';
  ctx.fillText('PASTE A TOKEN ADDRESS TO SCAN', W / 2, H * 0.5 + 12); ctx.textAlign = 'left';
}
fontsReady.then(() => { if (!data) idle(); });
