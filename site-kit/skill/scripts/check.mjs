// 使い方: node ~/skills/aldustry/scripts/check.mjs [--dir site] [--variants]
// 書き出した index.html を 390px と 1440px で調べ、結果を表で出す。1つでも ✗ があれば終了コード 1。
// --variants: content.json を一時ファイルにコピーして件数などを変え、同じ確認を行う。content.json は書き換えない。
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { WIDTHS, flag, siteDir, startBrowser, startServer } from "./lib.mjs";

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

const variants = [{ label: "本番", name: "main", data: content }];
if (flag("--variants")) {
  for (const n of [1, 2, 4, 7, 10, 0]) variants.push({ label: `全部の一覧を ${n} 件`, name: `n${n}`, data: mapArrays(content, resize(n)) });
  variants.push({ label: "写真なし", name: "noimg", data: mapStrings(content, (s) => (/\.(jpe?g|png|webp)$/i.test(s) ? "" : s)) });
}

const CATS = [
  ["はみ出し・横スクロール", ["page", "outside", "scrollers"]],
  ["文字サイズ", ["text"]],
  ["写真", ["images"]],
  ["一覧の空き", ["grids"]],
  ["一覧の写真の大きさ", ["photos"]],
  ["表の見出しの折り返し", ["labels"]],
  ["続く表の列の位置", ["tables"]],
  ["ヘッダーの高さ", ["header"]],
  ["ナビの行き先と見出し", ["nav"]],
];

const dirs = {};
for (const v of variants) {
  if (v.name === "main") continue;
  dirs[v.name] = build(v.data, v.name).folder;
}

const server = await startServer(dir, dirs);
const browser = await startBrowser();
let failed = false;
const results = [];
try {
  for (const v of variants) {
    const url = v.name === "main" ? `http://127.0.0.1:${server.port}/` : `http://127.0.0.1:${server.port}/__v/${v.name}/index.html`;
    const perWidth = {};
    for (const { name, w, h } of WIDTHS) {
      await browser.viewport(w, h);
      await browser.open(url);
      perWidth[name] = await browser.evalJson(browserCheck);
    }
    results.push({ v, perWidth });
  }
} finally {
  await browser.stop();
  await server.close();
  rmSync(tmp, { recursive: true, force: true });
}

const count = (r, keys) => keys.reduce((n, k) => n + r[k].length, 0);
const mark = (n) => (n === 0 ? "✓" : `✗ ${n}`);
const details = [];

console.log("## 本番ページの確認\n");
console.log("| 確認 | 390px | 1440px |\n|---|---|---|");
const main = results[0].perWidth;
for (const [label, keys] of CATS) {
  const a = count(main["390"], keys), b = count(main["1440"], keys);
  if (a + b) failed = true;
  console.log(`| ${label} | ${mark(a)} | ${mark(b)} |`);
  for (const w of ["390", "1440"]) for (const k of keys) for (const m of main[w][k].slice(0, 6)) details.push(`- ${w}px ${label}: ${m}`);
}
const facts = factCheck();
if (facts.length) failed = true;
console.log(`| 事実（値段・時間・電話）と書き出しの新しさ | ${facts.length ? "✗ " + facts.length : "✓"} | |`);
for (const f of facts.slice(0, 8)) details.push(`- 事実: ${f}`);

if (results.length > 1) {
  console.log("\n## 件数などを変えた試験\n");
  console.log("| 試験 | 390px | 1440px |\n|---|---|---|");
  for (const { v, perWidth } of results.slice(1)) {
    const all = CATS.flatMap(([, k]) => k);
    const a = count(perWidth["390"], all), b = count(perWidth["1440"], all);
    if (a + b) failed = true;
    console.log(`| ${v.label} | ${mark(a)} | ${mark(b)} |`);
    for (const w of ["390", "1440"]) for (const k of all) for (const m of perWidth[w][k].slice(0, 3)) details.push(`- ${v.label} ${w}px: ${m}`);
  }
}
if (details.length) console.log("\n## 詳細\n" + details.join("\n"));
console.log(failed ? "\n結果: ✗ 直す点があります" : "\n結果: ✓ すべて通りました");
process.exit(failed ? 1 : 0);
