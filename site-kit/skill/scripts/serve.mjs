// 使い方: node ~/skills/aldustry/scripts/serve.mjs --dir <サイトのフォルダ>
// サイトのフォルダの親を 127.0.0.1:8810 で配信し、見る URL を出す。8810 の配信がもう動いていれば、それを使う。
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { siteDir } from "./lib.mjs";

const PORT = 8810;
const dir = siteDir();
const name = basename(dir);
const url = `http://127.0.0.1:${PORT}/${name}/`;
const ok = async () => { try { return (await fetch(url)).status === 200; } catch { return false; } };

if (!existsSync(join(dir, "index.html"))) { console.error(`✗ ${dir}/index.html がない`); process.exit(1); }
if (!(await ok())) {
  let busy = false;
  try { await fetch(`http://127.0.0.1:${PORT}/`); busy = true; } catch {}
  if (busy) { console.error(`✗ ${PORT} で別のフォルダが配信されている。${url} が開けない`); process.exit(1); }
  spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], { cwd: dirname(dir), detached: true, stdio: "ignore" }).unref();
  for (let t = 0; t < 20 && !(await ok()); t++) await new Promise((r) => setTimeout(r, 250));
  if (!(await ok())) { console.error(`✗ ${url} を開けない`); process.exit(1); }
}
console.log(url);
