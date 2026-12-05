// 使い方: node build.mjs [content.json] [index.html]
// content.json の値を HTML にして書き出す。HTML の構造はこのファイルだけに書く。
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const contentPath = process.argv[2] ?? join(here, "content.json");
const outPath = process.argv[3] ?? join(here, "index.html");
const c = JSON.parse(readFileSync(contentPath, "utf8"));

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

// PC の列数。件数ごとに、最後の行が半分以上埋まる数にする。
const menuCols = (n) => ({ 1: 1, 2: 2, 3: 3, 4: 2, 5: 3, 6: 3, 7: 4, 8: 4, 9: 3, 10: 5 })[n] ?? (n > 10 ? 4 : 1);
const cols = menuCols(c.menu.items.length);

const menuItems = c.menu.items
  .map(
    (m) => `
        <li class="menu-item">
          <h3>${esc(m.name)}</h3>
          <p class="price">${esc(m.price)}</p>
          <p>${esc(m.text)}</p>
        </li>`
  )
  .join("");

const hourRows = c.hours.rows
  .map((r) => `
          <div class="hour-row"><dt>${esc(r.day)}</dt><dd>${esc(r.time)}</dd></div>`)
  .join("");

const html = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(c.shop.name)}</title>
  <meta name="description" content="${esc(c.shop.lead)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700&family=Noto+Sans+JP:wght@400;500&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="site-header">
    <p class="brand">${esc(c.shop.name)}</p>
    <nav aria-label="ページ内">
      <a href="#menu">パン</a>
      <a href="#hours">営業時間</a>
      <a href="#access">アクセス</a>
      <a href="#contact">問い合わせ</a>
    </nav>
  </header>

  <main>
    <section class="hero">
      <p class="kana">${esc(c.shop.kana)}</p>
      <h1>${esc(c.shop.name)}</h1>
      <p class="lead">${esc(c.shop.lead)}</p>
      <p class="intro">${esc(c.shop.intro)}</p>
    </section>

    <section class="menu" id="menu">
      <h2><span class="en">MENU</span>${esc(c.menu.title)}</h2>
      <ul class="menu-list" style="--cols:${cols}">${menuItems}
      </ul>
      <p class="note" data-note>${esc(c.menu.note)}</p>
    </section>

    <section class="hours" id="hours">
      <div class="wrap">
        <h2><span class="en">HOURS</span>${esc(c.hours.title)}</h2>
        <dl class="hour-list">${hourRows}
        </dl>
        <p class="note" data-note>${esc(c.hours.closed)}</p>
      </div>
    </section>

    <section class="access" id="access">
      <h2><span class="en">ACCESS</span>${esc(c.access.title)}</h2>
      <p class="address">${esc(c.access.address)}</p>
      <p>${esc(c.access.walk)}</p>
    </section>

    <section class="contact" id="contact">
      <h2><span class="en">CONTACT</span>${esc(c.contact.title)}</h2>
      <p>${esc(c.contact.text)}</p>
      <a class="tel-button" href="tel:${esc(c.contact.tel.replace(/-/g, ""))}">電話する　${esc(c.contact.tel)}</a>
    </section>
  </main>

  <footer class="site-footer">
    <p>${esc(c.shop.name)}</p>
  </footer>
</body>
</html>
`;

writeFileSync(outPath, html);
console.log(`書き出しました: ${outPath}`);
