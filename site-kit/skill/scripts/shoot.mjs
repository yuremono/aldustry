// 使い方: node ~/skills/aldustry/scripts/shoot.mjs [--dir site] [--out 保存先]
// 390px と 1440px で、画面1つ分ずつ縮小せずに撮る。全体を一度に撮らない。
// 撮る前に全部の写真が読み込めたことを確かめ、読み込めなければ止まる。
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { WIDTHS, arg, siteDir, startBrowser, startServer } from "./lib.mjs";

const out = resolve(arg("--out", mkdtempSync(join(tmpdir(), "shop-shots-"))));
mkdirSync(out, { recursive: true });

const prepare = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await Promise.all([...document.images].map((im) => {
    im.loading = "eager";
    return im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; setTimeout(r, 8000); });
  }));
  const bad = () => [...document.images].filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => i.getAttribute("src"));
  for (let t = 0; t < 6 && bad().length; t++) await wait(500);
  return JSON.stringify({ bad: bad(), height: document.documentElement.scrollHeight });
})()`;

const server = await startServer(siteDir());
const browser = await startBrowser();
let failed = false;
try {
  for (const { name, w, h } of WIDTHS) {
    await browser.viewport(w, h);
    await browser.open(`http://127.0.0.1:${server.port}/`);
    const { bad, height } = await browser.evalJson(prepare);
    if (bad.length) { console.error(`✗ ${name}px 読み込めない写真: ${bad.join(", ")}`); failed = true; continue; }
    // 上に固定される部品の高さだけ重ねて撮り、その下に隠れる部分を作らない
    const cover = Number(await browser.evalJson(`JSON.stringify(Math.max(0, ...[...document.body.querySelectorAll("*")].filter((e) => ["fixed", "sticky"].includes(getComputedStyle(e).position) && e.getBoundingClientRect().top <= 1).map((e) => e.getBoundingClientRect().height)))`));
    const step = Math.max(h / 2, h - cover);
    let i = 0;
    for (let y = 0; y < height; y += step) {
      await browser.evaluate(`scrollTo({ top: ${y}, behavior: "instant" })`);
      await browser.wait(400);
      const file = join(out, `w${name}-${String(i).padStart(2, "0")}.png`);
      await browser.screenshot(file);
      console.log(file);
      i++;
    }
  }
} finally {
  await browser.stop();
  await server.close();
}
process.exit(failed ? 1 : 0);
