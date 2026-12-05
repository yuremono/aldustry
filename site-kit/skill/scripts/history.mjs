// 使い方:
//   node ~/skills/aldustry/scripts/history.mjs --dir <サイト> save "<何を変えたか>"   今の content.json と img/ を控えに残す
//   node ~/skills/aldustry/scripts/history.mjs --dir <サイト> list                    控えの一覧（新しい順）
//   node ~/skills/aldustry/scripts/history.mjs --dir <サイト> restore <番号>          その控えに戻し、index.html を書き出し直す
// 控えはサイトのフォルダの .history/ に置く。git は使わない。
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { siteDir } from "./lib.mjs";

const dir = siteDir();
const root = join(dir, ".history");
const args = process.argv.slice(2).filter((a, i, all) => a !== "--dir" && all[i - 1] !== "--dir");
const [cmd, value] = args;
const list = () => (existsSync(root) ? readdirSync(root).filter((d) => existsSync(join(root, d, "note.txt"))).sort().reverse() : []);
const stamp = () => new Date().toLocaleString("sv-SE", { hour12: false }).replace(/[: ]/g, "-");

function save(note) {
  const to = join(root, stamp());
  mkdirSync(to, { recursive: true });
  cpSync(join(dir, "content.json"), join(to, "content.json"));
  if (existsSync(join(dir, "img"))) cpSync(join(dir, "img"), join(to, "img"), { recursive: true });
  writeFileSync(join(to, "note.txt"), note || "（説明なし）");
  return to;
}

if (cmd === "save") {
  console.log(`控えを残した: ${save(value)}`);
} else if (cmd === "list") {
  const items = list();
  if (!items.length) console.log("控えはまだない");
  items.forEach((d, i) => console.log(`${i + 1}. ${d.slice(0, 16).replace(/-(\d\d)-(\d\d)$/, " $1:$2")}  ${readFileSync(join(root, d, "note.txt"), "utf8")}`));
} else if (cmd === "restore") {
  const items = list();
  const d = items[Number(value) - 1];
  if (!d) { console.error(`✗ ${value} 番の控えはない（list で番号を見る）`); process.exit(1); }
  save(`戻す前の状態（${d} に戻した）`);
  const from = join(root, d);
  cpSync(join(from, "content.json"), join(dir, "content.json"));
  if (existsSync(join(from, "img"))) { rmSync(join(dir, "img"), { recursive: true, force: true }); cpSync(join(from, "img"), join(dir, "img"), { recursive: true }); }
  execFileSync(process.execPath, [join(dir, "build.mjs"), join(dir, "content.json"), join(dir, "index.html")], { stdio: "inherit" });
  console.log(`戻した: ${d}（${readFileSync(join(from, "note.txt"), "utf8")}）`);
} else {
  console.error("save / list / restore <番号> のどれかを付ける"); process.exit(2);
}
