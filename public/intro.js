// Intro: one face in the red light band gets scanned, then the scan window appears.
// The footage is /media/intro.mp4 (square, 720x720). The scan HUD is drawn on a canvas on top.
(function () {
  const root = document.getElementById('intro');
  if (!root) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let finished = false;
  const done = () => {
    if (finished) return; finished = true;
    root.classList.add('gone'); document.body.classList.add('ready');
    setTimeout(() => root.remove(), 900);
  };
  if (reduce) { done(); return; }

  const vid = root.querySelector('video.main');
  const back = root.querySelector('video.back');
  const cv = root.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const END = 5.2;
  // head box inside the 720x720 footage
  const HEAD = { x: 245, y: 170, w: 225, h: 305 };

  let W = 0, H = 0, DPR = 1;
  function size() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }
  size(); window.addEventListener('resize', size);

  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const MONO = '"IBM Plex Mono", monospace';

  // where the square footage sits on screen (fit height, centered; contain on narrow screens)
  function frameRect() {
    const s = Math.min(H, W) === W && W < H ? W : H;
    return { x: (W - s) / 2, y: (H - s) / 2, s };
  }

  function typeText(str, t0, t, cps = 38) { return str.slice(0, Math.max(0, Math.floor((t - t0) * cps))); }

  function draw(t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const f = frameRect(); const k = f.s / 720;
    const hx = f.x + HEAD.x * k, hy = f.y + HEAD.y * k, hw = HEAD.w * k, hh = HEAD.h * k;

    // fade in from black
    const fin = clamp(t / 0.6);
    if (fin < 1) { ctx.fillStyle = `rgba(5,1,2,${1 - fin})`; ctx.fillRect(0, 0, W, H); }

    // ---- face box: corner brackets that lock on ----
    const lock = ease((t - 0.5) / 0.5);
    if (t > 0.5) {
      const pad = (1 - lock) * 60;
      const x0 = hx - pad, y0 = hy - pad, x1 = hx + hw + pad, y1 = hy + hh + pad, L = 26;
      ctx.strokeStyle = `rgba(255,51,85,${0.9 * lock})`; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + L); ctx.lineTo(x0, y0); ctx.lineTo(x0 + L, y0);
      ctx.moveTo(x1 - L, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + L);
      ctx.moveTo(x0, y1 - L); ctx.lineTo(x0, y1); ctx.lineTo(x0 + L, y1);
      ctx.moveTo(x1 - L, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - L);
      ctx.stroke();
      // tick marks on the box sides
      ctx.fillStyle = `rgba(255,51,85,${0.5 * lock})`;
      for (let i = 1; i < 8; i++) { ctx.fillRect(x0 - 6, y0 + (i / 8) * (y1 - y0), 6, 1); ctx.fillRect(x1, y0 + (i / 8) * (y1 - y0), 6, 1); }
    }

    // ---- scan: line sweeps down the face twice, leaving a mesh ----
    const scanT = (t - 1.0) / 2.2; // 0..1 over two passes
    if (scanT > 0 && scanT < 1) {
      const pass = (scanT * 2) % 1;
      const sy = hy + pass * hh;
      ctx.save();
      ctx.beginPath(); ctx.rect(hx - 4, hy, hw + 8, hh); ctx.clip();
      const g = ctx.createLinearGradient(0, sy - 70, 0, sy);
      g.addColorStop(0, 'rgba(224,33,63,0)'); g.addColorStop(1, 'rgba(255,60,90,0.38)');
      ctx.fillStyle = g; ctx.fillRect(hx, sy - 70, hw, 70);
      // mesh points above the line
      ctx.fillStyle = 'rgba(255,120,140,0.7)';
      for (let i = 0; i < 160; i++) {
        const px = hx + rnd(i) * hw, py = hy + rnd(i + 500) * hh;
        if (py < sy && rnd(i + 900) > 0.35) ctx.fillRect(px, py, 2, 2);
      }
      ctx.strokeStyle = 'rgba(255,90,110,0.22)'; ctx.lineWidth = 1;
      for (let gy = hy; gy < sy; gy += 12) { ctx.beginPath(); ctx.moveTo(hx, gy); ctx.lineTo(hx + hw, gy); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = '#FF3355'; ctx.shadowColor = '#FF3355'; ctx.shadowBlur = 16;
      ctx.fillRect(hx - 40, sy - 1, hw + 80, 2); ctx.shadowBlur = 0;
    }

    // ---- readout panel to the right of the face ----
    const fs = Math.max(11, Math.round(f.s * 0.022));
    const rx = Math.min(hx + hw + 34, W - fs * 17), ry = hy + 10;
    ctx.font = `600 ${fs}px ${MONO}`; ctx.textBaseline = 'top';
    const pct = Math.round(clamp((t - 1.0) / 2.2) * 100);
    const lines = [
      [0.7, 'SCAN 01/01', 'rgba(245,230,232,0.9)'],
      [1.0, `FACE DETECTED  ${String(pct).padStart(3, ' ')}%`, 'rgba(245,230,232,0.9)'],
      [1.8, 'POST: "THIS TOKEN IS SAFE"', 'rgba(245,230,232,0.75)'],
      [2.5, 'SOURCE: NONE', '#FF3355'],
      [3.0, 'TIMESTAMP: NONE', '#FF3355'],
      [3.4, '> NO SOURCE, NO POST', '#FFFFFF'],
    ];
    lines.forEach(([at, s, col], i) => {
      if (t < at) return;
      ctx.fillStyle = col; ctx.fillText(typeText(s, at, t), rx, ry + i * fs * 1.7);
    });
    // progress bar under the first lines
    if (t > 1.0) {
      const bw = fs * 12;
      ctx.strokeStyle = 'rgba(255,51,85,0.6)'; ctx.strokeRect(rx, ry + fs * 3.2 - fs * 1.7 + fs * 1.4, bw, 4);
      ctx.fillStyle = '#FF3355'; ctx.fillRect(rx, ry + fs * 3.2 - fs * 1.7 + fs * 1.4, bw * pct / 100, 4);
    }

    // ---- title + red flash out ----
    if (t > 3.9) {
      const a = ease((t - 3.9) / 0.4);
      ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = `800 ${Math.round(Math.min(W * 0.08, 120))}px Inter, sans-serif`; ctx.fillStyle = '#F5E6E8';
      ctx.shadowColor = 'rgba(224,33,63,0.8)'; ctx.shadowBlur = 30;
      ctx.fillText('ProofCard', W / 2, H * 0.2); ctx.restore();
    }
    const out = clamp((t - (END - 0.7)) / 0.7);
    if (out > 0) {
      const bh = H * 0.05 + out * out * H; const by = f.y + f.s * 0.6;
      const g = ctx.createLinearGradient(0, by - bh, 0, by + bh);
      g.addColorStop(0, 'rgba(224,33,63,0)'); g.addColorStop(0.5, `rgba(240,40,70,${0.9 * out})`); g.addColorStop(1, 'rgba(224,33,63,0)');
      ctx.fillStyle = g; ctx.fillRect(0, by - bh, W, bh * 2);
    }
  }

  let t0 = null;
  function loop(now) {
    if (finished) return;
    if (t0 === null) t0 = now;
    const t = (now - t0) / 1000;
    draw(Math.min(t, END));
    if (t >= END) { done(); return; }
    requestAnimationFrame(loop);
  }
  root.querySelector('button').addEventListener('click', done);

  const start = () => { requestAnimationFrame(loop); };
  // Start when the footage can play (or after 1.5s anyway, so the page never gets stuck).
  let started = false;
  const go = () => { if (started) return; started = true; try { vid.play(); back.play(); } catch (e) {} start(); };
  vid.addEventListener('canplay', go, { once: true });
  vid.addEventListener('error', () => done(), { once: true });
  setTimeout(go, 1500);
})();
