#!/usr/bin/env node
// サイトを Cloudflare（Workers の静的サイト）に公開する。GitHub は使わない。
//   node publish.mjs --dir <サイト> [--name <公開名>]   公開する
//   node publish.mjs --dir <サイト> --check            ログインと公開名を確かめるだけ
//   node publish.mjs --dir <サイト> --login            ログインしていなければ、ブラウザで Cloudflare のログインを開いてから公開する
//   node publish.mjs --dir <サイト> --dry-run          公開するファイルの一覧を出すだけ
// 公開名は初回だけ --name で決め、サイトのフォルダの .publish.json に残す。
// Cloudflare へのログインは Cloudflare の公式の手順（wrangler login）で行い、このスクリプトは認証情報に触れない。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const WRANGLER = 'wrangler@4.166.0';
const EXCLUDE = new Set(['aldustry-options.html', 'node_modules', 'content.json', 'build.mjs', 'DESIGN.md', 'QUESTIONS.md', 'AGENTS.md', 'CLAUDE.md', 'package.json', 'package-lock.json', '__claudable_inspector.js']);

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const dir = path.resolve(opt('--dir') ?? fail('--dir <サイトのフォルダ> を付けてください'));
const checkOnly = args.includes('--check');
const dryRun = args.includes('--dry-run');

function fail(message) { console.error(`✗ ${message}`); process.exit(1); }
// npx は Windows では npx.cmd になるので、node から npm に同梱の npx-cli.js を直接呼ぶ
function npxCli() {
  const nodeDir = path.dirname(process.execPath);
  const found = [path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npx-cli.js'), path.join(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js')].find((p) => fs.existsSync(p));
  return found;
}
function wrangler(list, { inherit = false, cwd = os.tmpdir() } = {}) {
  // サイトのフォルダでは実行しない（wrangler がフォルダの中身を公開しないように）
  const cli = npxCli();
  const [cmd, pre] = cli ? [process.execPath, [cli]] : ['npx', []];
  const r = spawnSync(cmd, [...pre, '-y', WRANGLER, ...list], { cwd, encoding: 'utf8', stdio: inherit ? 'inherit' : 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  return { code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

if (!fs.existsSync(path.join(dir, 'index.html'))) fail('index.html がありません。先に書き出してください');

// 公開名
const recordPath = path.join(dir, '.publish.json');
const record = fs.existsSync(recordPath) ? JSON.parse(fs.readFileSync(recordPath, 'utf8')) : {};
const name = (opt('--name') ?? record.name ?? '').toLowerCase();
if (!name && !dryRun) fail('初回は --name <公開名> を付けてください（半角英小文字・数字・ハイフン、例：hitonose）。公開する URL は https://<公開名>.<アカウント名>.workers.dev になります');
if (name && !/^[a-z0-9][a-z0-9-]{0,56}[a-z0-9]$/.test(name)) fail(`公開名「${name}」は使えません。半角英小文字・数字・ハイフンで、2〜58文字にしてください`);

// 公開するファイルだけを集める
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'site-publish-'));
function copy(from, to) {
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || EXCLUDE.has(entry.name)) continue;
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) { fs.mkdirSync(dest, { recursive: true }); copy(src, dest); }
    else if (entry.isFile()) fs.copyFileSync(src, dest);
  }
}
copy(dir, out);

if (dryRun) {
  const list = [];
  const walk = (d, rel = '') => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = path.join(rel, e.name); if (e.isDirectory()) walk(path.join(d, e.name), r); else list.push(r); } };
  walk(out);
  fs.rmSync(out, { recursive: true, force: true });
  console.log(list.sort().join('\n'));
  process.exit(0);
}

// ログイン（Cloudflare の公式の手順）
let who = wrangler(['whoami']);
if (who.code !== 0 || /not authenticated|You are not logged in/i.test(who.out)) {
  if (checkOnly || !args.includes('--login')) {
    fs.rmSync(out, { recursive: true, force: true });
    console.log('Cloudflare にログインしていません。公開していません。\n依頼主に「これからブラウザに Cloudflare の画面が開くので、ログインして「Allow（許可）」を押してください」と伝え、了承を得てから --login を付けて実行してください。');
    process.exit(2);
  }
  console.log('Cloudflare にログインします。ブラウザが開いたら、内容を確かめて「Allow（許可）」を押してください。');
  if (wrangler(['login'], { inherit: true }).code !== 0) fail('Cloudflare にログインできませんでした');
  who = wrangler(['whoami']);
  if (who.code !== 0) fail('Cloudflare にログインできませんでした');
}
if (checkOnly) { fs.rmSync(out, { recursive: true, force: true }); console.log(`Cloudflare にログイン済み。公開名: ${name}`); process.exit(0); }

// 公開する（集めたファイルだけを Workers の静的サイトとして出す。同じ公開名なら上書きで更新）
const deployed = wrangler(['deploy', '--assets', out, '--name', name, '--compatibility-date', '2026-11-01'], { cwd: out });
fs.rmSync(out, { recursive: true, force: true });
if (deployed.code !== 0) fail(`公開できませんでした。公開名を変えると通ることがあります。\n${deployed.out.trim().split('\n').slice(-5).join('\n')}`);
const url = deployed.out.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/i)?.[0];
if (!url) fail(`公開した URL を読み取れませんでした。\n${deployed.out.trim().split('\n').slice(-5).join('\n')}`);

fs.writeFileSync(recordPath, `${JSON.stringify({ name, url, publishedAt: new Date().toISOString() }, null, 2)}\n`);
console.log(`✓ 公開しました: ${url}`);
console.log('  反映まで1分ほどかかることがあります。');
