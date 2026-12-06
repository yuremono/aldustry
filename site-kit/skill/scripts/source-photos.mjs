// node source-photos.mjs --dir <サイト> <元ページURL> ...
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { siteDir, startBrowser } from "./lib.mjs";

const dir = siteDir();
const args = process.argv.slice(2);
args.splice(args.indexOf("--dir"), 2);
const pages = [...new Set(args)];
if (!pages.length || pages.some(url => !/^https?:\/\//i.test(url))) {
  throw new Error("元サイトで確認するページの URL を指定してください");
}

async function collect() {
  const nav = performance.getEntriesByType("navigation")[0];
  if (!document.body || !/^https?:$/.test(location.protocol) || nav?.responseStatus >= 400) {
    throw new Error("元ページを表示できません");
  }
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const urls = new Set();
  function scan() {
    for (const image of document.images) {
      image.loading = "eager";
      if (image.currentSrc || image.src) urls.add(image.currentSrc || image.src);
    }
    for (const el of document.querySelectorAll("html, body, body *")) {
      for (const pseudo of [null, "::before", "::after"]) {
        const style = getComputedStyle(el, pseudo);
        if (pseudo && style.content === "none") continue;
        for (const match of style.backgroundImage.matchAll(/url\("([^"]+)"\)/g)) urls.add(match[1]);
      }
    }
  }
  for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
    scrollTo({ top: y, behavior: "instant" });
    await pause(180);
    scan();
    if (y > 100000) throw new Error("ページが長いためブラウザで画像を確認してください");
  }
  await pause(500);
  scan();
  return [...urls].map(url => ({ url, kind: "", description: "" }));
}

const browser = await startBrowser();
try {
  const review = [];
  for (const page of pages) {
    await browser.open(page);
    review.push({ page, images: await browser.evaluate(`(${collect})()`) });
  }
  const output = join(dir, ".source-photos.json");
  writeFileSync(output, JSON.stringify(review, null, 2) + "\n", { flag: "wx" });
  console.log(output);
} finally {
  await browser.stop();
}
