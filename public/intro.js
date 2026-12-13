// Intro: silhouettes fly in through a red light band and get scanned, then the page is revealed.
// Pure canvas, no assets. Silhouettes are generic drawn shapes, not real people.
(function () {
  const root = document.getElementById('intro');
  if (!root) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const done = () => { root.classList.add('gone'); document.body.classList.add('ready'); setTimeout(() => root.remove(), 900); };
  if (reduce) { done(); return; }

  const cv = root.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const off = document.createElement('canvas'); const octx = off.getContext('2d');
  const RED = [224, 33, 63];
  let W = 0, H = 0, DPR = 1;
  function size() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    for (const c of [cv, off]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }
  size(); window.addEventListener('resize', size);

  // head-and-shoulders profile in a 0..1 box, facing right
  const HEAD = [
    ['M', 0.30, 0.20], ['C', 0.32, 0.08, 0.52, 0.02, 0.62, 0.10], ['C', 0.70, 0.16, 0.72, 0.26, 0.71, 0.32],
    ['L', 0.745, 0.41], ['L', 0.79, 0.47], ['L', 0.745, 0.49], ['L', 0.755, 0.535], ['L', 0.735, 0.555], ['L', 0.745, 0.60],
    ['C', 0.70, 0.645, 0.64, 0.645, 0.60, 0.62], ['L', 0.60, 0.72], ['C', 0.72, 0.76, 0.95, 0.82, 1.0, 1.0],
    ['L', 0.0, 1.0], ['C', 0.02, 0.84, 0.20, 0.76, 0.34, 0.72], ['L', 0.36, 0.60], ['C', 0.26, 0.52, 0.24, 0.34, 0.30, 0.20],
  ];
  function headPath(c, x, y, s, flip) {
    c.beginPath();
    const X = (u) => x + (flip ? 1 - u : u) * s, Y = (v) => y + v * s;
    for (const p of HEAD) {
      if (p[0] === 'M') c.moveTo(X(p[1]), Y(p[2]));
      else if (p[0] === 'L') c.lineTo(X(p[1]), Y(p[2]));
      else c.bezierCurveTo(X(p[1]), Y(p[2]), X(p[3]), Y(p[4]), X(p[5]), Y(p[6]));
    }
    c.closePath();
  }

  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);

  // three silhouettes: start time, horizontal position, flip, label
  const FACES = [
    { t: 0.35, x: 0.22, flip: false, label: 'SOURCE: SCREENSHOT', ok: false },
    { t: 1.35, x: 0.74, flip: true, label: 'SOURCE: "TRUST ME"', ok: false },
    { t: 2.35, x: 0.50, flip: false, label: 'SOURCE: ONCHAIN · VERIFIED', ok: true },
  ];
  const END = 4.6;

  function band(c, t, grow) {
    // horizontal red light band with a soft glow
    const by = H * 0.6, bh = Math.max(22, H * 0.045) * (1 + grow * 30);
    const flick = 0.85 + 0.15 * Math.sin(t * 37) * Math.sin(t * 11);
    const g = c.createLinearGradient(0, by - bh * 2.2, 0, by + bh * 2.2);
    g.addColorStop(0, 'rgba(224,33,63,0)'); g.addColorStop(0.42, `rgba(224,33,63,${0.25 * flick})`);
    g.addColorStop(0.5, `rgba(240,40,70,${0.95 * flick})`); g.addColorStop(0.58, `rgba(224,33,63,${0.25 * flick})`); g.addColorStop(1, 'rgba(224,33,63,0)');
    c.fillStyle = g; c.fillRect(0, by - bh * 2.2, W, bh * 4.4);
    // faint upper haze
    const h2 = c.createRadialGradient(W * 0.1, by, 10, W * 0.1, by, W * 0.5);
    h2.addColorStop(0, `rgba(224,33,63,${0.18 * flick})`); h2.addColorStop(1, 'rgba(224,33,63,0)');
    c.fillStyle = h2; c.fillRect(0, 0, W, H);
  }

  function frame(t) {
    // ---- draw the clean scene offscreen ----
    octx.setTransform(DPR, 0, 0, DPR, 0, 0);
    octx.fillStyle = '#050102'; octx.fillRect(0, 0, W, H);
    const grow = clamp((t - (END - 0.6)) / 0.6);
    band(octx, t, ease(grow) * ease(grow));

    const S = Math.min(W, H) * 0.62;
    FACES.forEach((f, i) => {
      const lt = t - f.t; if (lt < 0) return;
      const last = i === FACES.length - 1;
      const life = last ? 1 : clamp(1 - (lt - 1.05) / 0.35); // earlier faces fade out
      if (life <= 0) return;
      const fly = ease(lt / 0.55); // fly in from depth
      const s = S * (0.35 + 0.65 * fly);
      const cx = W * f.x + (1 - fly) * (f.flip ? 160 : -160);
      const x = cx - s / 2, y = H * 0.6 - s * 0.62 + (1 - fly) * 40;
      octx.save(); octx.globalAlpha = Math.min(1, fly * 1.4) * life;
      headPath(octx, x, y, s, f.flip); octx.fillStyle = '#000'; octx.fill(); octx.fillRect(x, y + s - 1, s, H - (y + s) + 2); // body continues off-screen
      // red rim light
      octx.lineWidth = 2; octx.strokeStyle = 'rgba(224,33,63,0.55)'; octx.stroke();
      // scan line sweeping down the face
      const sp = clamp((lt - 0.35) / 0.6);
      if (sp > 0 && sp < 1) {
        const sy = y + s * 0.05 + sp * s * 0.9;
        octx.save(); headPath(octx, x, y, s, f.flip); octx.clip();
        const g = octx.createLinearGradient(0, sy - 60, 0, sy + 4);
        g.addColorStop(0, 'rgba(224,33,63,0)'); g.addColorStop(1, 'rgba(255,70,95,0.55)');
        octx.fillStyle = g; octx.fillRect(x, sy - 60, s, 64);
        octx.strokeStyle = 'rgba(255,90,110,0.35)'; octx.lineWidth = 1;
        for (let gy = y; gy < sy; gy += 14) { octx.beginPath(); octx.moveTo(x, gy); octx.lineTo(x + s, gy); octx.stroke(); }
        octx.restore();
        octx.fillStyle = '#FF3355'; octx.fillRect(x - 30, sy, s + 60, 2);
      }
      // readout
      if (lt > 0.5) {
        const tx = f.flip ? x + s * 0.02 : x + s * 0.62;
        const ty = y + s * 0.18;
        octx.font = `600 ${Math.round(Math.max(12, S * 0.03))}px "IBM Plex Mono", monospace`;
        octx.fillStyle = 'rgba(245,220,225,0.9)';
        const n = Math.floor(clamp((lt - 0.5) / 0.4) * 40);
        octx.fillText(`SCAN ${String(i + 1).padStart(2, '0')}/03`.slice(0, n), tx, ty);
        octx.fillStyle = f.ok ? '#FFFFFF' : '#E0213F';
        octx.fillText(f.label.slice(0, Math.max(0, n - 10)), tx, ty + S * 0.045);
        if (!f.ok && lt > 0.95) { octx.fillStyle = '#E0213F'; octx.fillRect(tx, ty + S * 0.045 - S * 0.012, octx.measureText(f.label).width, 2); }
      }
      octx.restore();
    });

    // title near the end
    if (t > 3.3) {
      const a = ease((t - 3.3) / 0.4);
      octx.save(); octx.globalAlpha = a * (1 - grow);
      octx.font = `800 ${Math.round(Math.min(W * 0.09, 140))}px Inter, sans-serif`;
      octx.textAlign = 'center'; octx.fillStyle = '#F5E6E8';
      octx.fillText('ProofCard', W / 2, H * 0.22);
      octx.font = `600 ${Math.round(Math.max(12, Math.min(W * 0.016, 22)))}px "IBM Plex Mono", monospace`;
      octx.fillStyle = '#E0213F'; octx.fillText('NO SOURCE, NO POST', W / 2, H * 0.22 + 44);
      octx.restore();
    }

    // ---- composite with wavy horizontal displacement (the glitchy look) ----
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#050102'; ctx.fillRect(0, 0, cv.width, cv.height);
    const strip = Math.round(3 * DPR);
    const amp = (2 + 5 * Math.max(0, Math.sin(t * 2.3))) * DPR;
    for (let y = 0; y < cv.height; y += strip) {
      const k = Math.floor(y / strip);
      let dx = Math.sin(y * 0.045 + t * 9) * amp + (rnd(k + Math.floor(t * 12) * 977) - 0.5) * amp * 1.6;
      if (rnd(k * 7 + Math.floor(t * 8)) > 0.985) dx *= 6; // occasional tear
      ctx.drawImage(off, 0, y, off.width, strip, dx, y, off.width, strip);
    }
    // grain
    const n = 900;
    ctx.fillStyle = 'rgba(224,33,63,0.5)';
    for (let i = 0; i < n; i++) {
      const gx = rnd(i * 3.1 + Math.floor(t * 24)) * cv.width, gy = rnd(i * 7.7 + Math.floor(t * 24) * 13) * cv.height;
      ctx.fillRect(gx, gy, DPR, DPR * (1 + (i % 3)));
    }
    // film edges
    ctx.strokeStyle = 'rgba(224,33,63,0.35)'; ctx.lineWidth = 2 * DPR;
    ctx.strokeRect(8 * DPR + Math.sin(t * 13) * DPR, 8 * DPR, cv.width - 16 * DPR, cv.height - 16 * DPR);
  }

  let t0 = null, stopped = false;
  function loop(now) {
    if (stopped) return;
    if (t0 === null) t0 = now;
    const t = (now - t0) / 1000;
    frame(Math.min(t, END));
    if (t >= END) { stopped = true; done(); return; }
    requestAnimationFrame(loop);
  }
  root.querySelector('button').addEventListener('click', () => { stopped = true; done(); });
  const start = () => requestAnimationFrame(loop);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start, start);
})();
