import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { readFile } from "node:fs/promises";
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";

export const WIDTHS = [
  { name: "390", w: 390, h: 844 },
  { name: "1440", w: 1440, h: 900 },
];

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".webp": "image/webp", ".svg": "image/svg+xml", ".gif": "image/gif", ".ico": "image/x-icon",
};

export const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : fallback;
};
export const flag = (name) => process.argv.includes(name);
export const siteDir = () => {
  const d = arg("--dir");
  if (!d) { console.error("--dir <サイトのフォルダ> を指定する"); process.exit(2); }
  return resolve(d);
};

// siteDir を配信する。/__v/<名前>/ は variants[名前] のフォルダを先に探し、なければ siteDir を返す。
export async function startServer(dir, variants = {}) {
  const send = async (res, file) => {
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    res.end(await readFile(file));
  };
  const server = createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      p = normalize(p).replace(/^(\.\.[/\\])+/, "");
      const m = p.match(/^\/__v\/([^/]+)\/(.*)$/);
      let candidates = [join(dir, p)];
      if (m) candidates = [...(variants[m[1]] ? [join(variants[m[1]], m[2])] : []), join(dir, m[2])];
      const file = candidates.find((f) => existsSync(f) && statSync(f).isFile());
      if (!file) { res.writeHead(404); res.end("not found"); return; }
      await send(res, file);
    } catch { res.writeHead(500); res.end("error"); }
  });
  const listen = (port) => new Promise((ok, ng) => { server.once("error", ng); server.listen(port, "127.0.0.1", () => ok(server.address().port)); });
  let port;
  try { port = await listen(8801); } catch (e) { if (e.code !== "EADDRINUSE") throw e; port = await listen(0); }
  return { port, close: () => new Promise((ok) => server.close(ok)) };
}

// 依頼主の Mac・Windows でも動くよう、Chrome 系のブラウザを headless で起動し、DevTools Protocol で直接操作する。
// 探す順：環境変数 ALDUSTRY_BROWSER、~/.aldustry/browser、Google Chrome、Chromium、Microsoft Edge、Brave。
const CANDIDATES = [
  process.env.ALDUSTRY_BROWSER,
  join(homedir(), ".aldustry", "browser"),
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  ...["PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"].flatMap((k) => (process.env[k] ? [
    join(process.env[k], "Google", "Chrome", "Application", "chrome.exe"),
    join(process.env[k], "Microsoft", "Edge", "Application", "msedge.exe"),
    join(process.env[k], "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
  ] : [])),
].filter(Boolean);

export function findBrowser() {
  return CANDIDATES.find((p) => existsSync(p) && statSync(p).isFile());
}

export async function startBrowser() {
  const bin = findBrowser();
  if (!bin) throw new Error("Chrome 系のブラウザが見つからない。Google Chrome を入れるか、ALDUSTRY_BROWSER にブラウザの実行ファイルを指定する");
  const profile = mkdtempSync(join(tmpdir(), "aldustry-browser-"));
  const proc = spawn(bin, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--mute-audio", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((ok, ng) => {
    let buf = "";
    const timer = setTimeout(() => ng(new Error("ブラウザが起動しない")), 20000);
    proc.stderr.on("data", (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(timer); ok(m[1]); }
    });
    proc.on("exit", () => ng(new Error("ブラウザが途中で終了した")));
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((ok, ng) => { ws.onopen = ok; ws.onerror = ng; });
  let id = 0;
  const waiting = new Map();
  const listeners = [];
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && waiting.has(msg.id)) {
      const { ok, ng } = waiting.get(msg.id);
      waiting.delete(msg.id);
      msg.error ? ng(new Error(msg.error.message)) : ok(msg.result);
    } else if (msg.method) for (const f of [...listeners]) f(msg);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, ng) => {
    const n = ++id;
    waiting.set(n, { ok, ng });
    ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const once = (method, sessionId) => new Promise((ok) => {
    const f = (msg) => { if (msg.method === method && msg.sessionId === sessionId) { listeners.splice(listeners.indexOf(f), 1); ok(msg.params); } };
    listeners.push(f);
  });
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const page = (m, p) => send(m, p, sessionId);
  await page("Page.enable");
  await page("Runtime.enable");
  const evaluate = async (js) => {
    const r = await page("Runtime.evaluate", { expression: js, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`ページの JS が失敗した: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  };
  return {
    async viewport(w, h) { await page("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }); },
    async open(url) { const loaded = once("Page.loadEventFired", sessionId); await page("Page.navigate", { url }); await loaded; },
    evaluate,
    // 結果が JSON の文字列になる式を実行して、取り出す
    async evalJson(js) { let v = await evaluate(js); if (typeof v === "string") v = JSON.parse(v); return v; },
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    async screenshot(file) { const { data } = await page("Page.captureScreenshot", { format: "png" }); writeFileSync(file, Buffer.from(data, "base64")); },
    async stop() {
      try { ws.close(); } catch {}
      proc.kill();
      await new Promise((r) => setTimeout(r, 300));
      rmSync(profile, { recursive: true, force: true });
    },
  };
}
