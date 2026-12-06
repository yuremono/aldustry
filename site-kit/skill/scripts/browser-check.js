(async (extraImages) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // 遅れて読み込む写真を、すべて読み込んでから調べる
  await Promise.all([...document.images].map((im) => {
    im.loading = "eager";
    return im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; setTimeout(r, 8000); });
  }));
  document.querySelectorAll("details").forEach((d) => (d.open = true));
  await wait(300);

  const vw = document.documentElement.clientWidth;
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
  };
  const name = (el) => {
    const c = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : "";
    return el.tagName.toLowerCase() + c;
  };
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== "visible") return true;
    }
    return false;
  };
  // 読み上げ用に隠した文字（1px 以下の枠）は、はみ出しの確認から外す
  const srOnly = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) { const r = p.getBoundingClientRect(); if (r.width <= 1 || r.height <= 1) return true; } return false; };
  const all = [...document.body.querySelectorAll("*")].filter((el) => !["SCRIPT", "STYLE", "NOSCRIPT", "SOURCE"].includes(el.tagName) && visible(el));

  const out = { shownPhotos: [], vw, page: [], outside: [], scrollers: [], images: [], grids: [], photos: [], tables: [], labels: [], header: [], nav: [], controls: [], overlaps: [] };

  if (document.documentElement.scrollWidth > vw + 1) out.page.push(`ページ幅 ${document.documentElement.scrollWidth}px > 画面 ${vw}px`);

  for (const el of all) {
    if (srOnly(el)) continue;
    const r = el.getBoundingClientRect();
    if ((r.right > vw + 1 || r.left < -1) && !clipped(el)) out.outside.push(`${name(el)} 右端 ${Math.round(r.right)}px`);
    const s = getComputedStyle(el);
    if (s.overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1) out.scrollers.push(`${name(el)} 中身 ${el.scrollWidth}px > 枠 ${el.clientWidth}px`);
  }

  // 単色のボタン上に直接描く文字が、背景と同じ色になっていないか。
  for (const el of all.filter((el) => el.matches("a[href], button"))) {
    const style = getComputedStyle(el);
    if (el.childElementCount || !el.textContent.trim() || style.backgroundImage !== "none" || style.textShadow !== "none") continue;
    if (style.color.startsWith("rgb(") && style.color === style.backgroundColor) {
      out.controls.push(`${name(el)}「${el.textContent.trim()}」の文字と背景が同じ色`);
    }
  }

  for (const im of document.images) {
    if (!visible(im)) continue;
    const r = im.getBoundingClientRect();
    const id = (im.getAttribute("src") ?? "").split("/").pop();
    if (!im.complete || im.naturalWidth === 0) { out.images.push(`${id} 読み込めていない`); continue; }
    const source = new URL(im.currentSrc || im.src);
    if (source.origin === location.origin && source.pathname.startsWith("/img/") && !srOnly(im) && (im.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true)) {
      out.shownPhotos.push(source.pathname.slice(1));
    }
    const fit = getComputedStyle(im).objectFit;
    if (fit === "fill") {
      const k = (r.width / r.height) / (im.naturalWidth / im.naturalHeight);
      if (Math.abs(k - 1) > 0.03) out.images.push(`${id} 伸び・潰れ（比 ${k.toFixed(2)}）`);
    }
    if (im.naturalWidth < r.width - 1) out.images.push(`${id} 解像度不足（元 ${im.naturalWidth}px < 表示 ${Math.round(r.width)}px）`);
  }

  for (const el of all) {
    const s = getComputedStyle(el);
    if (s.display !== "grid") continue;
    const tracks = s.gridTemplateColumns.split(" ").map(parseFloat).filter((x) => !Number.isNaN(x));
    if (tracks.length < 2) continue;
    const items = [...el.children].filter((c) => visible(c) && getComputedStyle(c).position !== "absolute");
    if (!items.length) continue;
    const gap = parseFloat(s.columnGap) || 0;
    const colW = tracks[0];
    // 縦の範囲が重なる項目を同じ行とみなす（上下中央揃えでも1行と数える）
    const boxes = items.map((c) => ({ r: c.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top);
    const rowSpans = [];
    let bottom = -Infinity;
    for (const { r } of boxes) {
      const span = Math.max(1, Math.round((r.width + gap) / (colW + gap)));
      if (r.top >= bottom - 1) { rowSpans.push(0); bottom = r.bottom; } else bottom = Math.max(bottom, r.bottom);
      rowSpans[rowSpans.length - 1] += span;
    }
    const last = rowSpans[rowSpans.length - 1];
    const filled = Math.min(1, last / tracks.length);
    if (filled <= 0.5) out.grids.push(`${name(el)} 最後の行が ${last}/${tracks.length} 列しか埋まっていない（${items.length}件）`);
  }

  // 表の見出し（dt・th）の短い文字が折り返していない
  for (const el of document.querySelectorAll("dt, th")) {
    if (!visible(el)) continue;
    const t = el.textContent.trim();
    if (!t || t.length > 14) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)));
    if (tops.size > 1) out.labels.push(`${name(el)}「${t}」が ${tops.size} 行に折り返している`);
  }

  // 上に固定される部品が画面の高さの15%以下
  const vh = window.innerHeight;
  for (const el of all) {
    const pos = getComputedStyle(el).position;
    if (pos !== "fixed" && pos !== "sticky") continue;
    const h = el.getBoundingClientRect().height;
    if (h > vh * 0.15) out.header.push(`${name(el)} 高さ ${Math.round(h)}px > 画面の15% ${Math.round(vh * 0.15)}px`);
  }
  // 固定しないヘッダーも、最初の画面の25%以下（ナビが何段にも折り返して中身を押し下げない）
  const head = document.querySelector("header");
  if (head && visible(head) && !["fixed", "sticky"].includes(getComputedStyle(head).position)) {
    const h = head.getBoundingClientRect().height;
    if (h > vh * 0.25) out.header.push(`header 高さ ${Math.round(h)}px > 画面の25% ${Math.round(vh * 0.25)}px（ナビを減らすか開閉式にする）`);
  }

  // ページ内リンクの行き先があり、行き先に見出しがある
  for (const a of document.querySelectorAll('a[href^="#"]')) {
    const id = decodeURIComponent(a.getAttribute("href").slice(1));
    if (!id) continue;
    const t = document.getElementById(id);
    if (!t || !visible(t)) out.nav.push(`「${a.textContent.trim()}」の行き先 #${id} がない`);
    else if (!t.querySelector("h1, h2, h3")) out.nav.push(`「${a.textContent.trim()}」の行き先 #${id} に見出しがない`);
  }

  // 写真に中身の説明（alt）がある
  for (const im of document.images) {
    if (visible(im) && !(im.getAttribute("alt") ?? "").trim()) out.images.push(`${(im.getAttribute("src") ?? "").split("/").pop()} 説明（alt）が空`);
  }

  // 同じ一覧の写真は同じ大きさでそろえる
  for (const el of all) {
    const st = getComputedStyle(el);
    if (st.display !== "grid" || st.gridTemplateColumns.split(" ").length < 2) continue;
    // 同じ幅の枠どうしで、写真の幅を比べる（大判と小さい写真を意図して並べた一覧は比べない）
    const groups = new Map();
    for (const c of el.children) {
      const im = [...c.querySelectorAll("img")].find(visible);
      if (!im) continue;
      const k = Math.round(c.getBoundingClientRect().width / 4);
      groups.set(k, [...(groups.get(k) ?? []), im.getBoundingClientRect().width]);
    }
    for (const ws of groups.values()) {
      if (ws.length < 2) continue;
      const max = Math.max(...ws), min = Math.min(...ws);
      if (min < max * 0.9) out.photos.push(`${name(el)} 同じ幅の枠で写真の幅がそろっていない（${Math.round(min)}〜${Math.round(max)}px）`);
    }
  }

  // 同じ列数の表が続くとき、列の位置をそろえる
  const tbls = [...document.querySelectorAll("table")].filter(visible);
  for (let i = 1; i < tbls.length; i++) {
    const cols = (t) => [...(t.rows[0]?.cells ?? [])].map((c) => Math.round(c.getBoundingClientRect().left));
    const a = cols(tbls[i - 1]), b = cols(tbls[i]);
    if (a.length < 2 || a.length !== b.length || tbls[i - 1].getBoundingClientRect().width !== tbls[i].getBoundingClientRect().width) continue;
    const d = Math.max(...a.map((x, k) => Math.abs(x - b[k])));
    if (d > 4) out.tables.push(`table ${i}・${i + 1} 番目の列の位置が ${d}px ずれている`);
  }

  // 文字どうしの重なり。背景のない固定表示の文字は、同じ横の範囲をスクロールで通る本文と必ず重なる
  {
    const opaque = (el) => { const c = getComputedStyle(el).backgroundColor; return c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c); };
    const fixedRoot = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) { const ps = getComputedStyle(p).position; if (ps === "fixed" || ps === "sticky") return p; } return null; };
    const covered = (el, root) => { for (let p = el; p && p !== root.parentElement; p = p.parentElement) if (opaque(p)) return true; return false; };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.textContent.trim() && n.parentElement && visible(n.parentElement) && !srOnly(n.parentElement) && !["SCRIPT", "STYLE", "NOSCRIPT"].includes(n.parentElement.tagName) ? 1 : 2 });
    window.scrollTo(0, 0); await wait(50);
    const fixed = [], flow = [];
    for (let n; (n = walker.nextNode()); ) {
      const range = document.createRange(); range.selectNodeContents(n);
      const fr = fixedRoot(n.parentElement);
      const label = n.textContent.trim().slice(0, 16);
      for (const r of range.getClientRects()) {
        if (r.width <= 1 || r.height <= 1) continue;
        if (fr) { if (getComputedStyle(fr).position === "fixed" && !covered(n.parentElement, fr)) fixed.push({ label, left: r.left, right: r.right }); }
        else flow.push({ n, label, left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY });
      }
    }
    const cross = (A, B) => Math.min(A.right, B.right) - Math.max(A.left, B.left) >= 4;
    for (const f of fixed) {
      const hit = [...new Set(flow.filter((t) => cross(f, t) && t.label !== f.label).map((t) => t.label))];
      if (hit.length) out.overlaps.push(`固定表示の「${f.label}」に、スクロールすると「${hit[0]}」など${hit.length}か所の文字が重なる（背景を付けるか、本文と横の位置を分ける）`);
    }
    const seen = new Set();
    for (let i = 0; i < flow.length; i++) for (let j = i + 1; j < flow.length; j++) {
      const A = flow[i], B = flow[j];
      if (A.n === B.n || !cross(A, B) || Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) < 0.4 * Math.min(A.bottom - A.top, B.bottom - B.top)) continue;
      const key = A.label + "|" + B.label; if (seen.has(key)) continue; seen.add(key);
      out.overlaps.push(`「${A.label}」と「${B.label}」の文字が重なる`);
    }
  }

  // 同じ写真を2か所で使わない
  const allowedExtras = new Map();
  for (const [src, extra] of extraImages) {
    const key = new URL(src, document.baseURI).href.split("?")[0];
    allowedExtras.set(key, (allowedExtras.get(key) ?? 0) + extra);
  }
  const srcCount = new Map();
  for (const im of document.images) if (visible(im) && !im.closest("header, footer, nav")) { const k = (im.currentSrc || im.src).split("?")[0]; srcCount.set(k, (srcCount.get(k) ?? 0) + 1); }
  for (const [k, n] of srcCount) if (n > 1 + (allowedExtras.get(k) ?? 0)) out.images.push(`${k.split("/").pop()} を ${n} か所で使っている`);

  return JSON.stringify(out);
})
