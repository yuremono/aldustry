// プレビュー用の配信。依存パッケージなし。
// - プロジェクトのフォルダを 127.0.0.1 で配信する
// - content.json・build.mjs・style.css・img/ が変われば build.mjs で書き出し直す
// - HTML に点検用スクリプトと自動再読み込みを差し込む（ファイルには書かない）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = process.cwd();
const args = process.argv.slice(2);
const portIdx = args.indexOf('--port');
const port = Number(portIdx >= 0 ? args[portIdx + 1] : process.env.PORT || 3100);

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const WATCH = ['content.json', 'build.mjs', 'style.css', 'img'];

let version = Date.now();
let building = false;
let pending = false;

function build() {
  if (!fs.existsSync(path.join(root, 'build.mjs'))) { version = Date.now(); return; }
  if (building) { pending = true; return; }
  building = true;
  const child = spawn(process.execPath, ['build.mjs'], { cwd: root, stdio: 'inherit' });
  child.on('exit', (code) => {
    building = false;
    if (code !== 0) console.error(`[site] build.mjs が失敗しました（終了コード ${code}）`);
    version = Date.now();
    if (pending) { pending = false; build(); }
  });
}

let timer = null;
function schedule() { clearTimeout(timer); timer = setTimeout(build, 200); }
for (const name of WATCH) {
  const p = path.join(root, name);
  try { fs.watch(p, { recursive: true }, schedule); } catch { /* まだ無い */ }
}
// 後から作られたファイルも拾う
fs.watch(root, (_e, file) => { if (file && WATCH.includes(String(file))) schedule(); });

const INJECT = `<script src="/__claudable_inspector.js" defer></script><script>(()=>{let v=null;setInterval(async()=>{try{const r=await fetch('/__site/version');const t=await r.text();if(v&&t!==v)location.reload();v=t;}catch{}},1000);})();</script>`;

const PLACEHOLDER = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>作成中</title><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;color:#555;background:#faf8f4"><p>サイトを作っています。できあがるとここに表示されます。</p></body></html>`;

function send(res, code, type, body) { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); }

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/__site/version') return send(res, 200, 'text/plain', String(version));
  if (rel === '/__claudable_inspector.js') rel = '/public/__claudable_inspector.js';
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(root, rel);
  if (!file.startsWith(root + path.sep) || /(^|\/)\.(?!well-known)/.test(rel) || rel.startsWith('/node_modules')) return send(res, 404, 'text/plain', 'not found');
  fs.readFile(file, (err, data) => {
    if (err) {
      if (rel === '/index.html') return send(res, 200, TYPES['.html'], PLACEHOLDER.replace('</body>', INJECT + '</body>'));
      return send(res, 404, 'text/plain', 'not found');
    }
    const ext = path.extname(file).toLowerCase();
    if (ext === '.html') {
      const html = data.toString('utf8');
      return send(res, 200, TYPES[ext], html.includes('</body>') ? html.replace('</body>', INJECT + '</body>') : html + INJECT);
    }
    send(res, 200, TYPES[ext] || 'application/octet-stream', data);
  });
}).listen(port, '127.0.0.1', () => {
  console.log(`[site] ✓ Ready in 0ms - http://127.0.0.1:${port}`);
  build();
});
