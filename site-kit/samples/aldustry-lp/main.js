(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 大判リソ（固定キャンバス） ---------- */
  const cv = document.getElementById('riso');
  const ctx = cv.getContext('2d');
  const INK = { pink: '#FF48B0', yellow: '#FFE800', blue: '#3255A4', green: '#2E9E55', orange: '#FF7A1A', black: '#2A2730' };
  const PAPER = '#F2ECE0';
  let W = 0, H = 0, DPR = 1;
  const patterns = {};

  function makePattern(color) {
    const s = 9, c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.beginPath(); g.arc(s / 2, s / 2, s * 0.32, 0, Math.PI * 2); g.fill();
    return ctx.createPattern(c, 'repeat');
  }
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const k in INK) patterns[k] = makePattern(INK[k]);
  }

  // インク1色を刷る：ベタ＋網点を少しずらして重ね、版ずれを出す
  function ink(color, path, dx = 0, dy = 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = INK[color];
    ctx.globalAlpha = 0.9;
    path(); ctx.fill();
    ctx.translate(dx || 3, dy || 2);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = patterns[color];
    path(); ctx.fill();
    ctx.restore();
  }

  /* うねり帯：ねじれながら流れる多色のリボン */
  const ribbonColors = ['blue', 'pink', 'yellow', 'green', 'orange', 'pink', 'blue'];
  function ribbons(t) {
    ribbonColors.forEach((c, i) => {
      const base = H * (0.5 + i * 0.06), amp = H * 0.11, k = (Math.PI * 2) / (W * 0.95);
      const ph = t * 0.00035 * (1 + i * 0.12) + i * 0.9, tw = t * 0.0006 + i;
      const th = Math.max(40, H * 0.08);
      const pts = [];
      for (let x = -40; x <= W + 40; x += 16) {
        const y = base + Math.sin(x * k + ph) * amp;
        const w = th * (0.25 + 0.75 * Math.abs(Math.cos(x * k * 0.7 + tw)));
        pts.push([x, y - w / 2, y + w / 2]);
      }
      ink(c, () => {
        ctx.beginPath();
        pts.forEach((p, j) => (j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        for (let j = pts.length - 1; j >= 0; j--) ctx.lineTo(pts[j][0], pts[j][2]);
        ctx.closePath();
      }, 4, 3);
    });
  }

  /* 道具の重ね刷り：仕事の道具を手描きの線で刷り、それぞれ動かす
     座標は 1600×900 の版の上で決め、画面いっぱいに敷く */
  let boil = 0, seed = 0;
  const R = () => { seed++; const x = Math.sin(seed * 127.1 + boil * 311.7) * 43758.5453; return x - Math.floor(x); };
  const J = (a) => (R() - 0.5) * 2 * a;
  // 手で置いた点を、少し揺らしてなめらかにつなぐ
  function smooth(pts, closed = true, amp = 3) {
    const p = pts.map(([x, y]) => [x + J(amp), y + J(amp)]), n = p.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.beginPath();
    if (closed) {
      const s = mid(p[n - 1], p[0]); ctx.moveTo(s[0], s[1]);
      for (let i = 0; i < n; i++) { const q = mid(p[i], p[(i + 1) % n]); ctx.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]); }
      ctx.closePath();
    } else {
      ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < n - 1; i++) { const q = mid(p[i], p[i + 1]); ctx.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]); }
      ctx.lineTo(p[n - 1][0], p[n - 1][1]);
    }
  }
  // 角のある形（ものさし・柄）：辺はまっすぐ、角だけ少し揺らす
  function poly(pts, amp = 2.5) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + J(amp), y + J(amp)) : ctx.moveTo(x + J(amp), y + J(amp))));
    ctx.closePath();
  }
  // 手で描いた楕円：点ごとに半径を少し変える
  function blob(cx, cy, rx, ry, n = 14, amp = 0.035) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = 1 + J(amp); pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    return pts;
  }
  function inkLine(color, path, w, dx = 3, dy = 2) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w;
    ctx.strokeStyle = INK[color]; ctx.globalAlpha = 0.9; path(); ctx.stroke();
    ctx.translate(dx, dy); ctx.globalAlpha = 0.5; ctx.strokeStyle = patterns[color]; path(); ctx.stroke();
    ctx.restore();
  }
  const at = (x, y, r, fn) => { ctx.save(); ctx.translate(x, y); if (r) ctx.rotate(r); fn(); ctx.restore(); };

  function wheel(t) {
    at(210, 290, t * 0.0004, () => {
      inkLine('blue', () => smooth(blob(0, 0, 318, 318, 24, 0.01), true, 2), 36);
      inkLine('blue', () => {
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2, b = a + (i % 2 ? 0.16 : -0.16);
          ctx.moveTo(Math.cos(a) * 34 + J(2), Math.sin(a) * 34 + J(2));
          ctx.lineTo(Math.cos(b) * 302 + J(3), Math.sin(b) * 302 + J(3));
        }
      }, 6);
      ink('blue', () => smooth(blob(0, 0, 50, 50, 10, 0.06)));
    });
  }
  function ruler(t) {
    const s = Math.sin(t * 0.0005) * 46;
    at(-60 + s * 0.97, 610 - s * 0.24, -0.24, () => {
      ink('yellow', () => poly([[0, 0], [1260, 0], [1260, 118], [0, 118]]));
      inkLine('black', () => {
        ctx.beginPath();
        for (let x = 40, i = 0; x < 1240; x += 24, i++) {
          const len = i % 5 === 0 ? 44 : i % 5 === 2 ? 28 : 18;
          ctx.moveTo(x + J(1.5), 4); ctx.lineTo(x + J(1.5), 4 + len + J(2));
        }
      }, 4, 2, 1);
    });
  }
  function flower(t) {
    at(800, 720, Math.sin(t * 0.0012) * 0.05, () => {
      inkLine('green', () => smooth([[0, 0], [-14, -160], [-4, -300], [0, -380]], false), 20);
      ink('green', () => smooth([[0, -170], [110, -280], [300, -320], [230, -210], [70, -150]]));
      ink('green', () => smooth([[-4, -100], [-120, -170], [-280, -150], [-170, -80], [-40, -70]]));
      at(0, -440, Math.sin(t * 0.0009) * 0.1, () => {
        for (let i = 0; i < 6; i++) at(0, 0, (i / 6) * Math.PI * 2 + 0.3, () => ink('pink', () => smooth(blob(118, 0, 92, 62, 12, 0.05)), 4, 3));
        ink('yellow', () => smooth(blob(0, 0, 66, 64, 12, 0.04)));
        ink('orange', () => smooth(blob(6, 6, 40, 38, 10, 0.08)), 2, 2);
      });
    });
  }
  function scissors(t) {
    const o = 0.22 + 0.16 * Math.sin(t * 0.003);
    at(250, 660, -0.95, () => {
      [o, -o].forEach((a) => at(0, 0, a, () => {
        ink('green', () => smooth([[-20, -22], [200, -26], [430, -10], [540, 0], [430, 12], [200, 24], [-20, 20]], true, 2));
        inkLine('green', () => smooth([[-10, 0], [-90, a > 0 ? -20 : 20], [-150, a > 0 ? -30 : 30]], false), 24);
        inkLine('green', () => smooth(blob(-235, a > 0 ? -40 : 40, 85, 58, 12, 0.04)), 26);
      }));
      ink('black', () => smooth(blob(0, 0, 16, 16, 8, 0.1)));
    });
  }
  function book(t) {
    const lift = (Math.sin(t * 0.0016) + 1) / 2;
    at(690, 905, 0, () => {
      ink('blue', () => smooth([[-560, -20], [-300, -70], [0, -30], [300, -70], [560, -20], [560, 40], [-560, 40]], true, 3));
      inkLine('yellow', () => smooth([[-520, -48], [-280, -96], [0, -58], [280, -96], [520, -48]], false), 26);
      ink('pink', () => poly([[0, -70], [-60, -300], [-200, -335], [-380, -330], [-520, -300], [-540, -60], [-360, -95], [-170, -100], [-50, -85]], 2));
      ink('pink', () => poly([[0, -70], [60, -300], [200, -335], [380, -330], [520, -300], [540, -60], [360, -95], [170, -100], [50, -85]], 2));
      // めくれかけた1枚
      const k = 1 - 0.55 * lift, up = 60 * lift;
      ink('pink', () => smooth([[0, -76], [70 * k, -310 - up], [230 * k, -350 - up * 1.3], [470 * k, -330 - up], [500 * k, -80 - up * 0.4], [300 * k, -110], [90 * k, -96]]), 4, 3);
      inkLine('blue', () => smooth([[0, -90], [-6, -250], [0, -400]], false), 6);
      inkLine('blue', () => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const y = -280 + i * 30;
          ctx.moveTo(-430, y + 40 + J(2)); ctx.lineTo(-120, y + 20 + J(2));
          if (i < 4) { ctx.moveTo(140 * (1 - 0.4 * lift), y + 10 - 40 * lift + J(2)); ctx.lineTo(400 * (1 - 0.4 * lift), y + 30 - 40 * lift + J(2)); }
        }
      }, 7, 2, 1);
    });
  }
  function hammer(t) {
    const p = (t % 1800) / 1800;
    const a = p < 0.72 ? -0.2 * (p / 0.72) : p < 0.8 ? -0.2 * (1 - (p - 0.72) / 0.08) : 0.025 * Math.sin((p - 0.8) * 40) * (1 - p);
    at(1230, 560, 0.32 + a, () => {
      ink('black', () => poly([[-32, 0], [32, 0], [26, -390], [-26, -390]]));
      ink('black', () => smooth([[-170, -470], [60, -480], [110, -440], [100, -370], [-170, -360], [-200, -410]], true, 2.5));
      ink('black', () => smooth(blob(-196, -414, 34, 58, 10, 0.05)), 3, 2);
      inkLine('black', () => smooth([[90, -450], [200, -440], [270, -380], [300, -300]], false), 48);
    });
  }
  function bread(t) {
    at(1360, 420 + Math.sin(t * 0.001) * 8, -0.2, () => {
      ink('yellow', () => smooth(blob(0, 0, 350, 150, 18, 0.03)));
      ctx.save(); ctx.globalAlpha = 0.28; ink('orange', () => smooth(blob(30, 80, 260, 52, 16, 0.04)), 3, 2); ctx.restore();
      ctx.globalAlpha = 0.7; [-200, -60, 80, 210].forEach((x) => ink('orange', () => smooth([[x - 50, -70], [x + 50, -100], [x + 80, -80], [x - 20, -40]], true, 2), 2, 1)); ctx.globalAlpha = 1;
    });
  }
  function cup(t) {
    at(1240, 830, 0, () => {
      inkLine('blue', () => smooth(blob(250, -40, 78, 92, 12, 0.04)), 40);
      ink('blue', () => smooth([[-245, -190], [0, -205], [245, -190], [222, 90], [180, 210], [-180, 210], [-222, 90]]));
      ink('black', () => smooth(blob(0, -182, 210, 42, 14, 0.03)), 3, 2);
      for (let i = 0; i < 3; i++) {
        const off = ((t * 0.03 + i * 50) % 120);
        ctx.save(); ctx.globalAlpha = 1 - off / 120;
        inkLine('pink', () => {
          const x0 = -80 + i * 80, pts = [];
          for (let y = 0; y <= 100; y += 25) pts.push([x0 + Math.sin(y * 0.06 + t * 0.003 + i) * 14, -240 - off - y]);
          smooth(pts, false, 1.5);
        }, 10);
        ctx.restore();
      }
    });
  }
  function toolsScene(t) {
    boil = Math.floor(t / 160); seed = 0;
    const s = Math.max(W / 1600, H / 900);
    ctx.save();
    ctx.translate((W - 1600 * s) / 2, (H - 900 * s) / 2);
    ctx.scale(s, s);
    wheel(t); ruler(t); flower(t); scissors(t); book(t); hammer(t); bread(t); cup(t);
    ctx.restore();
  }

  /* 広がる弧：右端から外へ広がり続ける同心円 */
  const arcColors = ['black', 'orange', 'green', 'blue', 'pink', 'yellow'];
  function arcs(t) {
    const cx = W * 1.02, cy = H * 0.5, step = Math.max(70, H * 0.09), band = step * 0.78;
    const shift = (t * 0.02) % step, gen = Math.floor((t * 0.02) / step);
    for (let k = 0; k < 12; k++) {
      const r = H * 0.08 + k * step + shift;
      const c = arcColors[((k - gen) % 6 + 6) % 6];
      ink(c, () => {
        ctx.beginPath();
        ctx.arc(cx, cy, r + band / 2, Math.PI * 0.5, Math.PI * 1.5);
        ctx.arc(cx, cy, Math.max(0, r - band / 2), Math.PI * 1.5, Math.PI * 0.5, true);
        ctx.closePath();
      });
    }
    const blobs = [[0.18, 0.02, 0.2, 'pink'], [0.1, 1.0, 0.24, 'green'], [0.62, 0.95, 0.16, 'pink'], [0.55, 0.05, 0.12, 'yellow']];
    blobs.forEach(([bx, by, br, c], i) => {
      const y = by * H + Math.sin(t * 0.0008 + i) * 16;
      ink(c, () => { ctx.beginPath(); ctx.arc(bx * W, y, br * H, 0, Math.PI * 2); }, 5, 3);
    });
  }

  /* わき上がり：下から重なる丸・ジグザグ・しずくと、昇っていく紙ふぶき */
  const hills = Array.from({ length: 9 }, (_, i) => ({
    x: (i / 8) * 1.1 - 0.05, r: 0.12 + ((i * 37) % 10) / 70, c: ['yellow', 'pink', 'blue', 'green', 'orange'][i % 5], p: i * 1.7,
  }));
  const bits = Array.from({ length: 70 }, (_, i) => ({
    x: Math.random(), y: Math.random(), r: 3 + Math.random() * 7, v: 0.00002 + Math.random() * 0.00005,
    c: ['pink', 'yellow', 'blue', 'green', 'orange'][i % 5], drop: i % 9 === 0,
  }));
  function confetti(t) {
    hills.forEach((h, i) => {
      const r = h.r * Math.max(W, H) * 0.55;
      const y = H + r * 0.25 + Math.sin(t * 0.0007 + h.p) * 18 - (i % 2 ? r * 0.3 : 0);
      ctx.save(); ctx.globalAlpha = 0.95; ctx.fillStyle = INK[h.c];
      ctx.beginPath(); ctx.arc(h.x * W, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.translate(4, 2); ctx.globalAlpha = 0.5; ctx.fillStyle = patterns[h.c]; ctx.fill(); ctx.restore();
    });
    ['pink', 'yellow'].forEach((c, j) => {
      const yb = H * (0.8 + j * 0.06), a = 26, seg = 60, off = (t * 0.03 * (j ? -1 : 1)) % (seg * 2);
      ink(c, () => {
        ctx.beginPath();
        let x = -seg * 2 + off, up = true;
        ctx.moveTo(x, yb);
        for (; x < W + seg * 2; x += seg, up = !up) ctx.lineTo(x + seg, yb + (up ? -a : a));
        for (; x > -seg * 3 + off; x -= seg, up = !up) ctx.lineTo(x - seg, yb + 18 + (up ? -a : a));
        ctx.closePath();
      });
    });
    bits.forEach((b) => {
      b.y -= b.v * 8;
      if (b.y < -0.05) { b.y = 1.05; b.x = Math.random(); }
      const x = b.x * W + Math.sin(t * 0.001 + b.r) * 14, y = b.y * H;
      ink(b.c, () => {
        ctx.beginPath();
        if (b.drop) { ctx.ellipse(x, y, b.r * 2.2, b.r * 4, 0.5, 0, Math.PI * 2); }
        else ctx.arc(x, y, b.r, 0, Math.PI * 2);
      }, 2, 1);
    });
  }

  const scenes = { ribbons, tools: toolsScene, arcs, confetti };
  let cur = 'ribbons', prev = null, swapAt = 0;
  const visible = new Set();
  let raf = 0;

  function frame(t) {
    raf = 0;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    const a = Math.min(1, (t - swapAt) / 700);
    if (prev && a < 1) { ctx.globalAlpha = 1; scenes[prev](t * 0.5); }
    if (prev && a < 1) {
      // 前の場面の上に、紙をかぶせてから次の場面を刷る
      ctx.globalAlpha = a; ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.globalAlpha = prev && a < 1 ? a : 1; scenes[cur](t * 0.5); ctx.restore();
    if (!reduce && visible.size) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  resize();
  addEventListener('resize', () => { resize(); kick(); });

  const wins = document.querySelectorAll('[data-bg]');
  const winIO = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
    // 画面の中央に最も近い窓の背景にする
    let best = null, bd = Infinity;
    visible.forEach((el) => {
      const r = el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - H / 2);
      if (d < bd) { bd = d; best = el; }
    });
    if (best && best.dataset.bg !== cur) { prev = cur; cur = best.dataset.bg; swapAt = performance.now(); }
    kick();
  }, { threshold: [0, 0.25, 0.5] });
  wins.forEach((w) => winIO.observe(w));
  kick();

  if (reduce) return;

  /* ---------- 見出し：1文字ずつに分ける ---------- */
  function split(el) {
    const chars = [];
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          [...n.textContent].forEach((ch) => {
            if (ch.trim() === '') { frag.append(ch); return; }
            const s = document.createElement('span');
            s.className = 'ch'; s.textContent = ch;
            frag.append(s); chars.push(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName === 'RUBY') {
          // ルビは語ごと1つの単位で出す
          n.classList.add('ch'); chars.push(n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    return chars;
  }

  /* 弟子が見出しの下を歩き、通ったところから文字が出る */
  const SPRITE = { src: 'img/opt/n-walk-sprite.webp', frames: 8 };
  const spriteImg = new Image();
  spriteImg.src = SPRITE.src;

  // 行ごとに、弟子が行の左端の外から右端の外まで歩く。2行目は1行目を歩き終えてから
  function walkReveal(h) {
    const chars = h.__chars;
    const box = h.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(h).fontSize);
    const ok = spriteImg.complete && spriteImg.naturalWidth;
    const hgt = fs * 1.5;
    const fw = ok ? (spriteImg.naturalWidth / SPRITE.frames) * (hgt / spriteImg.naturalHeight) : 0;
    const lines = [];
    chars.forEach((c) => {
      const r = c.getBoundingClientRect();
      const top = Math.round(r.top - box.top);
      let ln = lines.find((l) => Math.abs(l.top - top) < fs * 0.5);
      if (!ln) { ln = { top, bottom: 0, left: Infinity, right: 0, items: [] }; lines.push(ln); }
      ln.bottom = Math.max(ln.bottom, r.bottom - box.top);
      ln.left = Math.min(ln.left, r.left - box.left);
      ln.right = Math.max(ln.right, r.right - box.left);
      ln.items.push([c, r.left - box.left + r.width / 2]);
    });
    let el = null;
    if (ok) {
      el = document.createElement('span');
      el.className = 'walker';
      Object.assign(el.style, {
        width: fw + 'px', height: hgt + 'px',
        backgroundImage: `url(${SPRITE.src})`, backgroundSize: `${fw * SPRITE.frames}px ${hgt}px`,
      });
      h.append(el);
    }
    const walkLine = (i) => {
      const ln = lines[i];
      if (!ln) { if (el) { el.style.transition = 'opacity .4s'; el.style.opacity = 0; setTimeout(() => el.remove(), 500); } return; }
      const from = ln.left - fw, to = ln.right - fw * 0.2;
      const D = Math.max(1600, ln.items.length * 280);
      const start = performance.now();
      if (el) {
        el.style.transition = 'none';
        el.style.top = ln.bottom - hgt * 0.9 + 'px';
        el.style.transform = `translateX(${from}px)`;
        el.style.opacity = 0;
        requestAnimationFrame(() => { el.style.transition = 'opacity .3s'; el.style.opacity = 1; });
      }
      const tick = (now) => {
        const p = Math.min(1, (now - start) / D);
        const x = from + p * (to - from);
        if (el) {
          el.style.transform = `translateX(${x}px)`;
          el.style.backgroundPosition = `${-(Math.floor(now / 150) % SPRITE.frames) * fw}px 0`;
        }
        ln.items.forEach(([c, cx]) => { if (!c.classList.contains('on') && x + fw * 0.4 > cx) c.classList.add('on'); });
        if (p < 1) { requestAnimationFrame(tick); return; }
        // 行の端で歩きながら消え、次の行の頭から現れる
        if (el) { el.style.transition = 'opacity .35s'; el.style.opacity = 0; }
        setTimeout(() => walkLine(i + 1), 380);
      };
      requestAnimationFrame(tick);
    };
    if (!ok) { chars.forEach((c, i) => setTimeout(() => c.classList.add('on'), i * 70)); return; }
    walkLine(0);
  }

  /* 縦書きの見出し：助手が紙束を投げ、紙束が列を落ちていくにつれて文字が出る */
  const THROW = { src: 'img/opt/throw-sprite.webp', frames: 6, ratio: 0.5 };
  const BUNDLE = { src: 'img/opt/paper-sprite.webp', frames: 4, ratio: 0.75 };
  [THROW, BUNDLE].forEach((o) => { o.img = new Image(); o.img.src = o.src; });
  function spriteEl(o, h) {
    const w = h * o.ratio, el = document.createElement('span');
    el.className = 'flyer';
    Object.assign(el.style, { width: w + 'px', height: h + 'px', backgroundImage: `url(${o.src})`, backgroundSize: `${w * o.frames}px ${h}px` });
    el.__w = w; document.body.append(el);
    return el;
  }
  const moveTo = (el, x, y, r = 0) => (el.style.transform = `translate(${x}px, ${y}px) rotate(${r}deg)${el.__flip ? " scaleX(-1)" : ""}`);
  const frameOf = (el, o, i) => (el.style.backgroundPosition = `${-i * el.__w}px 0`);

  function throwReveal(h) {
    const cols = [...h.children];
    const fs = parseFloat(getComputedStyle(h).fontSize);
    const page = (r) => ({ l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY, w: r.width, h: r.height });
    // 助手の背丈は画面の高さで決める（MV は 25svh、ほかは 20svh 相当）
    const GH = innerHeight * (h.matches(".mv_it") ? 0.25 : 0.2);
    const girl = spriteEl(THROW, GH);
    // PC で data-throw-from があれば、その枠の上に立って左の見出しへ投げる。
    // それ以外は縦書き2行目の白い枠の上に立ち、右の1行目へ向かって投げる
    const from = h.dataset.throwFrom && matchMedia("(min-width: 1281px)").matches && document.querySelector(h.dataset.throwFrom);
    let gx, gy;
    if (from) { const a = page(from.getBoundingClientRect()); gx = a.l + 24; gy = a.t - GH * 0.84; }
    else { girl.__flip = true; const s2 = page(cols[1].getBoundingClientRect()); gx = s2.l + s2.w / 2 - girl.__w / 2; gy = s2.t - GH * 0.84; }
    moveTo(girl, gx, gy); frameOf(girl, THROW, 0);
    girl.style.opacity = 0; requestAnimationFrame(() => { girl.style.transition = 'opacity .4s'; girl.style.opacity = 1; });
    const PH = fs * 0.95;
    const chars = h.__chars;
    // 1回だけ投げる。紙束は最初の文字に当たったら消え、そこから文字が順に出る。助手は文字が出始めたら消える
    const reveal = () => {
      girl.style.transition = 'opacity .8s'; girl.style.opacity = 0; setTimeout(() => girl.remove(), 900);
      chars.forEach((c, i) => setTimeout(() => c.classList.add('on'), i * 140));
    };
    const fly = () => {
      const p = spriteEl(BUNDLE, PH);
      const r = chars[0].getBoundingClientRect();
      const sx = girl.__flip ? gx + girl.__w * 0.9 - p.__w / 2 : gx + GH * 0.05, sy = gy + GH * 0.25;
      const tx = r.left + scrollX + r.width / 2 - p.__w / 2, ty = r.top + scrollY - PH * 0.3;
      const A = 700, t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / A), e = 1 - (1 - k) * (1 - k);
        frameOf(p, BUNDLE, Math.floor(now / 130) % BUNDLE.frames);
        moveTo(p, sx + (tx - sx) * e, sy + (ty - sy) * k - Math.sin(Math.PI * k) * fs * 1.6, girl.__flip ? 30 - 30 * k : -30 + 30 * k);
        if (k < 1) { requestAnimationFrame(tick); return; }
        p.remove(); reveal();
      };
      requestAnimationFrame(tick);
    };
    if (!(THROW.img.complete && BUNDLE.img.complete)) { girl.remove(); chars.forEach((c, i) => setTimeout(() => c.classList.add('on'), i * 140)); return; }
    let f = 0;
    const step = () => {
      frameOf(girl, THROW, f);
      if (f === 3) fly();
      if (f < THROW.frames - 1) { f++; setTimeout(step, f === 3 ? 110 : 190); }
    };
    setTimeout(step, 300);
  }

  function seqReveal(h) {
    h.__chars.forEach((c, i) => setTimeout(() => c.classList.add('on'), 200 + i * 70));
  }

  const heads = document.querySelectorAll('[data-walk], [data-chars], [data-throw]');
  heads.forEach((h) => {
    h.__chars = split(h);
    if (h.hasAttribute('data-first') && h.__chars[0]) h.__chars[0].classList.add('ch-first');
  });
  const headIO = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      headIO.unobserve(e.target);
      const t = e.target;
      t.hasAttribute('data-walk') ? walkReveal(t) : t.hasAttribute('data-throw') ? throwReveal(t) : seqReveal(t);
    });
  }, { threshold: 0.15 });
  heads.forEach((h) => headIO.observe(h));

  /* ---------- イラスト：入ってきたら弾み、そのあと待機の動き ---------- */
  const illIO = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      illIO.unobserve(e.target);
      const el = e.target;
      setTimeout(() => el.classList.add('in'), Math.random() * 200);
      setTimeout(() => el.classList.add('idle'), 1300);
    });
  }, { threshold: 0.2 });
  document.querySelectorAll('.ill').forEach((el) => illIO.observe(el));
})();
