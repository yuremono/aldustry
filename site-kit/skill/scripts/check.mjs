// 使い方: node ~/skills/aldustry/scripts/check.mjs [--dir site] [--variants | --initial]
// 書き出した index.html を 390px と 1440px で調べ、結果を表で出す。1つでも ✗ があれば終了コード 1。
// --variants: content.json を一時ファイルにコピーして件数などを変え、同じ確認を行う。content.json は書き換えない。
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { WIDTHS, flag, siteDir, startBrowser, startServer } from "./lib.mjs";

import { checkPhotoReview } from "./photo-review.mjs";

const initial = flag("--initial");
const dir = siteDir();
const here = dirname(fileURLToPath(import.meta.url));
const browserCheck = readFileSync(join(here, "browser-check.js"), "utf8");
const content = JSON.parse(readFileSync(join(dir, "content.json"), "utf8"));
const tmp = mkdtempSync(join(tmpdir(), "shop-check-"));

const build = (contentObj, name) => {
  const folder = join(tmp, name);
  mkdirSync(folder, { recursive: true });
  const cfile = join(folder, "content.json");
  writeFileSync(cfile, JSON.stringify(contentObj));
  const out = join(folder, "index.html");
  execFileSync(process.execPath, [join(dir, "build.mjs"), cfile, out], { stdio: ["ignore", "ignore", "inherit"] });
  return { folder, out };
};

// ---- 事実の確認（ブラウザ不要）
const FACT = /[¥￥]\s?\d[\d,]*|\d[\d,]*円|\d{1,2}:\d{2}|\d{1,2}時(?:\d{1,2}分)?|\d{2,4}-\d{2,4}-\d{3,4}|〒?\d{3}-\d{4}/g;
const strings = (v) => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : []);
const htmlText = (h) =>
  h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const tokens = (s) => new Set(s.match(FACT) ?? []);

function factCheck() {
  const problems = [];
  const html = readFileSync(join(dir, "index.html"), "utf8");
  const fresh = readFileSync(build(content, "fresh").out, "utf8");
  const lf = (s) => s.replace(/\r\n/g, "\n");
  if (lf(fresh) !== lf(html)) problems.push("index.html が content.json と一致しない（node build.mjs を実行する）");
  const want = tokens(strings(content).join("\n"));
  const got = tokens(htmlText(html));
  for (const t of want) if (!got.has(t)) problems.push(`content.json にあり index.html にない: ${t}`);
  for (const t of got) if (!want.has(t)) problems.push(`index.html にだけある: ${t}`);
  return problems;
}

// ---- 件数などを変えた content
const resize = (n) => (arr) => (n === 0 || arr.length === 0 ? [] : Array.from({ length: n }, (_, i) => arr[i % arr.length]));
const mapArrays = (v, f) =>
  Array.isArray(v) ? f(v.map((x) => mapArrays(x, f))) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapArrays(x, f)])) : v;
const mapStrings = (v, f) =>
  Array.isArray(v) ? v.map((x) => mapStrings(x, f)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapStrings(x, f)])) : typeof v === "string" ? f(v) : v;

// 件数を増やすために複製した画像参照だけを、重複の許容数に加える。
function imageCounts(data) {
  const counts = new Map();
  for (const value of strings(data)) {
    if (/\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#].*)?$/i.test(value)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return counts;
}

const originalImages = imageCounts(content);
const variants = [{ label: "本番", name: "main", data: content }];
if (initial || flag("--variants")) {
  for (const n of [1, 2, 4, 7, 10, 0]) variants.push({ label: `全部の一覧を ${n} 件`, name: `n${n}`, data: mapArrays(content, resize(n)) });
  variants.push({ label: "写真なし", name: "noimg", data: mapStrings(content, (s) => (/\.(jpe?g|png|webp)$/i.test(s) ? "" : s)) });
}

// broken：壊れているもの。直す。 notice：見た目の判断。知らせるだけで、依頼主の望みならそのまま残す
const CATS = [
  ["はみ出し・横スクロール", ["page", "outside", "scrollers"], "broken"],
  ["写真", ["images"], "broken"],
  ["ボタンの文字", ["controls"], "broken"],
  ["文字の重なり", ["overlaps"], "broken"],
  ["ナビの行き先と見出し", ["nav"], "broken"],
  ["一覧の空き", ["grids"], "notice"],
  ["一覧の写真の大きさ", ["photos"], "notice"],
  ["表の見出しの折り返し", ["labels"], "notice"],
  ["続く表の列の位置", ["tables"], "notice"],
  ["ヘッダーの高さ", ["header"], "notice"],
];

const dirs = {};
for (const v of variants) {
  if (v.name === "main") continue;
  dirs[v.name] = build(v.data, v.name).folder;
}

const server = await startServer(dir, dirs);
const browser = await startBrowser();
const results = [];
try {
  for (const v of variants) {
    const url = v.name === "main" ? `http://127.0.0.1:${server.port}/` : `http://127.0.0.1:${server.port}/__v/${v.name}/index.html`;
    const extraImages = [...imageCounts(v.data)]
      .map(([src, count]) => [src, count - (originalImages.get(src) ?? 0)])
      .filter(([, extra]) => extra > 0);
    const check = `(${browserCheck})(${JSON.stringify(extraImages)})`;
    const perWidth = {};
    for (const { name, w, h } of WIDTHS) {
      await browser.viewport(w, h);
      await browser.open(url);
      perWidth[name] = await browser.evalJson(check);
    }
    results.push({ v, perWidth });
  }
} finally {
  await browser.stop();
  await server.close();
  rmSync(tmp, { recursive: true, force: true });
}

const broken = initial ? checkPhotoReview(dir, results[0].perWidth).map(p => `- 元写真: ${p}`) : [];
const notices = [];
const collect = (label, perWidth, prefix, limit) => {
  for (const [name, keys, kind] of CATS) for (const w of ["390", "1440"]) for (const k of keys) for (const m of perWidth[w][k].slice(0, limit)) {
    (kind === "broken" ? broken : notices).push(`- ${prefix}${w}px ${name}: ${m}`);
  }
};
collect("本番", results[0].perWidth, "", 6);
for (const f of factCheck().slice(0, 8)) broken.push(`- 事実: ${f}`);
// 使う写真ごとに、DESIGN.md に写っているものの記録があるか
{
  let design = "";
  try { design = readFileSync(join(dir, "DESIGN.md"), "utf8"); } catch {}
  const lines = design.split("\n");
  const used = [...new Set(strings(content).filter((v) => !/^(?:https?:|data:|\/\/)/.test(v) && /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(v)))];
  for (const img of used) if (!lines.some((l) => l.includes(img.split("/").pop()) && l.includes("写っている"))) broken.push(`- 写真の記録: ${img} の「写っているもの」が DESIGN.md にない（素材を選ぶの「写真の記録」）`);
}
for (const { v, perWidth } of results.slice(1)) collect(v.label, perWidth, `${v.label} `, 3);

console.log("## 直すもの（壊れている）\n");
console.log(broken.length ? broken.join("\n") : "なし");
console.log("\n## 気になる点（見た目の判断。依頼主の望みでそうなったなら残す）\n");
console.log(notices.length ? notices.join("\n") : "なし");
process.exit(broken.length ? 1 : 0);
