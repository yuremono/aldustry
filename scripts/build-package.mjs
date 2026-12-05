// 配るフォルダを作る: <out>/aldustry-mac と <out>/aldustry-windows（zip にするのは build-package.sh）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const out = path.resolve(process.argv[2] ?? path.join(root, 'dist'));
fs.rmSync(out, { recursive: true, force: true });
const tarball = path.join(out, 'app.tar.gz');
fs.mkdirSync(out, { recursive: true });
execFileSync('git', ['-C', root, 'archive', '--format=tar.gz', '--prefix=app/', '-o', tarball, 'HEAD']);

function pack(name, files, convert) {
  const dir = path.join(out, name);
  fs.mkdirSync(dir);
  for (const f of files) fs.copyFileSync(f, path.join(dir, path.basename(f)));
  fs.copyFileSync(tarball, path.join(dir, 'app.tar.gz'));
  if (convert) for (const f of fs.readdirSync(dir)) convert(path.join(dir, f));
}
const kit = path.join(root, 'site-kit');
const list = (d) => fs.readdirSync(d).map((f) => path.join(d, f));

pack('aldustry-mac', [...list(path.join(kit, 'package', 'mac')), path.join(kit, 'install.sh')], (f) => {
  if (/\.(command|sh)$/.test(f)) fs.chmodSync(f, 0o755);
});
// Windows PowerShell 5.1 が日本語を読めるよう、ps1 と txt は BOM 付き UTF-8・改行は CRLF にする
pack('aldustry-windows', [...list(path.join(kit, 'package', 'windows')), path.join(kit, 'install.ps1')], (f) => {
  if (!/\.(ps1|txt|cmd)$/.test(f)) return;
  const text = fs.readFileSync(f, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n').replace(/\n/g, '\r\n');
  fs.writeFileSync(f, (f.endsWith('.cmd') ? '' : '﻿') + text);
});
fs.rmSync(tarball);
console.log(out);
