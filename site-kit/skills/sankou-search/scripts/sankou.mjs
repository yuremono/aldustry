// SANKOU!（https://sankoudesign.com/）から参考サイトの候補を集める。
//   node sankou.mjs catalog --out <dir>/catalog.json
//   node sankou.mjs gather --routes <dir>/routes.json --out <dir>/candidates.json [--limit 120]
//   node sankou.mjs thumbs --candidates <dir>/candidates.json --ids <掲載URL,...> --out <dir>/thumbs
// ページは node で取得し、ヘッドレスのブラウザの DOMParser で読む（ページのスクリプトは動かさない）。
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const { startBrowser } = await import(join(here, "..", "..", "aldustry", "scripts", "lib.mjs"));

const HOST = "sankoudesign.com";
const BASE = "https://sankoudesign.com/";
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE = 16 * 1024 * 1024;
const UA = "Mozilla/5.0 (compatible; sankou-search/1.0)";

const [cmd, ...rest] = process.argv.slice(2);
const opt = (name, fallback) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : fallback; };
const fail = (m) => { console.error(JSON.stringify({ error: m })); process.exit(1); };
const writeJson = (file, v) => { mkdirSync(dirname(resolve(file)), { recursive: true }); writeFileSync(file, JSON.stringify(v, null, 2) + "\n"); };

function checkUrl(url) {
  const u = new URL(url);
  if (u.protocol !== "https:" || u.hostname !== HOST || u.username || u.password || (u.port && u.port !== "443")) throw new Error(`SANKOU! 以外の URL: ${url}`);
  return u;
}

// 転送を1つずつたどり、SANKOU! の外へ出ないことを確かめる
async function fetchLimited(url, max, accept) {
  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    checkUrl(current);
    const res = await fetch(current, { redirect: "manual", headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { current = new URL(res.headers.get("location"), current).href; continue; }
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${current}`);
    const type = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (accept && !accept.includes(type)) throw new Error(`想定外の種類 ${type}: ${current}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > max) throw new Error(`大きすぎる: ${current}`);
    return { buf, finalUrl: current, type };
  }
  throw new Error(`転送が多すぎる: ${url}`);
}

const CATALOG_JS = (html, base) => `(() => {
  const doc = new DOMParser().parseFromString(${JSON.stringify(html)}, "text/html");
  const base = ${JSON.stringify(base)};
  const text = (n) => (n?.textContent || "").replace(/\\s+/g, " ").trim();
  const out = new Map();
  for (const menu of doc.querySelectorAll('ul.menu-bar[aria-label="カテゴリメニュー"]')) {
    const add = (a, group) => {
      let href; try { href = new URL(a.getAttribute("href") || "", base).href; } catch { return; }
      const u = new URL(href);
      if (u.hostname !== "${HOST}" || !u.pathname.includes("/category/")) return;
      const label = text(a); if (!label || !group) return;
      const list = out.get(href) || []; if (!list.some((p) => p[0] === group && p[1] === label)) list.push([group, label]); out.set(href, list);
    };
    for (const tpl of menu.querySelectorAll("template")) {
      const group = text([...tpl.parentElement.children].find((c) => c.tagName === "BUTTON"));
      for (const a of tpl.content.querySelectorAll("a")) add(a, group);
    }
    for (const li of menu.children) for (const a of li.querySelectorAll(":scope > a")) add(a, menu.getAttribute("aria-label"));
  }
  return JSON.stringify([...out].map(([id, pairs]) => ({ id, text: [...pairs.map(([g, l]) => "group: " + g + " | label: " + l), id].join(" | ") })));
})()`;

const CARDS_JS = (html, base) => `(() => {
  const doc = new DOMParser().parseFromString(${JSON.stringify(html)}, "text/html");
  const base = ${JSON.stringify(base)};
  const abs = (v) => { try { return v ? new URL(v.trim(), base).href : ""; } catch { return ""; } };
  const text = (n) => (n?.textContent || "").replace(/\\s+/g, " ").trim();
  const seen = new Set(); const out = [];
  const items = [...doc.querySelectorAll('#wrapper_inner article[class^="clip"] li')].filter((li) => li.querySelector("figure"));
  for (const li of items) {
    const internal = [...li.querySelectorAll(".m_btn a, a.detail-link, a")].map((a) => abs(a.getAttribute("href"))).find((h) => { try { const u = new URL(h); return u.hostname === "${HOST}" && !u.pathname.startsWith("/category/") && !u.hash && u.pathname.length > 1; } catch { return false; } });
    const detail = internal || ""; if (!detail || seen.has(detail)) continue; seen.add(detail);
    const imgs = [...li.querySelectorAll("img")];
    let title = (imgs.find((i) => (i.getAttribute("alt") || "").trim())?.getAttribute("alt") || "").trim();
    const thumb = imgs[0] ? abs(imgs[0].getAttribute("data-src") || imgs[0].getAttribute("src")) : "";
    let site = "";
    for (const a of li.querySelectorAll("figure a")) { const h = abs(a.getAttribute("href")); try { const u = new URL(h); if (/^https?:$/.test(u.protocol) && u.hostname !== "${HOST}") { site = h; break; } } catch {} }
    let note = text(li); if (title) note = note.replace(title, "").trim();
    note = note.slice(0, 180).trim(); if (!title) title = note.slice(0, 100) || detail;
    out.push({ id: detail, title, note, site, thumbnail: thumb });
  }
  const next = doc.querySelector('a[rel~="next"], a.next');
  return JSON.stringify({ cards: out, next: next ? abs(next.getAttribute("href")) : "" });
})()`;

async function withBrowser(fn) {
  const browser = await startBrowser();
  try { return await fn(browser); } finally { await browser.stop(); }
}

if (cmd === "catalog") {
  const out = opt("--out") || fail("--out が必要");
  const { buf, finalUrl } = await fetchLimited(BASE, MAX_BYTES, ["text/html"]);
  const list = await withBrowser((b) => b.evalJson(CATALOG_JS(buf.toString("utf8"), finalUrl)));
  writeJson(out, list);
  console.log(JSON.stringify({ categories: list.length, out }));
  if (!list.length) console.error(JSON.stringify({ status: "empty_or_structure_changed" }));
} else if (cmd === "gather") {
  const routesFile = opt("--routes") || fail("--routes が必要");
  const out = opt("--out") || fail("--out が必要");
  const limit = Number(opt("--limit", "120"));
  const routes = JSON.parse(readFileSync(routesFile, "utf8"));
  if (!Array.isArray(routes) || !routes.length) fail("routes は1件以上の配列");
  const merged = new Map(); const reports = [];
  await withBrowser(async (b) => {
    for (const r of routes) {
      if (!r.axis || !!r.url === !!r.query) { reports.push({ ...r, status: "error", error: "axis と、url か query のどちらか1つが要る" }); continue; }
      const url = r.url || `${BASE}?s=${encodeURIComponent(r.query)}`;
      try {
        const { buf, finalUrl } = await fetchLimited(url, MAX_BYTES, ["text/html"]);
        const { cards, next } = await b.evalJson(CARDS_JS(buf.toString("utf8"), finalUrl));
        const kept = cards.slice(0, limit);
        const redirectedToCategory = !!r.query && new URL(finalUrl).pathname.startsWith("/category/");
        reports.push({ axis: r.axis, requested_url: url, final_url: finalUrl, query: r.query || null, keyword_redirected_to_category: redirectedToCategory, count: kept.length, available_count: cards.length, next_url: next, status: kept.length ? "ok" : "empty_or_structure_changed" });
        for (const c of kept) {
          const m = merged.get(c.id) || { ...c, axes: [], sources: [] };
          if (!m.axes.includes(r.axis)) m.axes.push(r.axis);
          if (!m.sources.includes(finalUrl)) m.sources.push(finalUrl);
          merged.set(c.id, m);
        }
      } catch (e) { reports.push({ axis: r.axis, requested_url: url, status: "error", error: String(e.message || e) }); }
    }
  });
  const candidates = [...merged.values()].sort((a, b) => b.axes.length - a.axes.length);
  writeJson(out, candidates);
  const summary = { routes: reports, unique_candidates: candidates.length, multiple_axes: candidates.filter((c) => c.axes.length > 1).length, errors: reports.filter((r) => r.status === "error").length };
  writeJson(out.replace(/\.json$/, "") + ".summary.json", summary);
  console.log(JSON.stringify(summary));
  process.exit(summary.errors ? 1 : 0);
} else if (cmd === "thumbs") {
  const candidates = JSON.parse(readFileSync(opt("--candidates") || fail("--candidates が必要"), "utf8"));
  const ids = (opt("--ids") || fail("--ids が必要")).split(",").map((s) => s.trim()).filter(Boolean);
  const out = opt("--out") || fail("--out が必要");
  mkdirSync(out, { recursive: true });
  const saved = [];
  for (const id of ids) {
    const c = candidates.find((x) => x.id === id);
    if (!c?.thumbnail) { saved.push({ id, error: "候補かサムネイルが見つからない" }); continue; }
    try {
      const { buf, type } = await fetchLimited(c.thumbnail, MAX_IMAGE, ["image/png", "image/jpeg", "image/webp"]);
      const file = join(out, createHash("sha256").update(c.thumbnail).digest("hex").slice(0, 16) + (type === "image/png" ? ".png" : type === "image/webp" ? ".webp" : ".jpg"));
      writeFileSync(file, buf);
      saved.push({ id, title: c.title, file });
    } catch (e) { saved.push({ id, error: String(e.message || e) }); }
  }
  console.log(JSON.stringify(saved, null, 2));
} else {
  fail("使い方: node sankou.mjs catalog|gather|thumbs ...");
}
