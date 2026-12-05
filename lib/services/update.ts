/**
 * Aldustry の更新。GitHub の Releases に出た新しい版を確かめ、その版のインストールスクリプトで入れ直す。
 * 作ったサイト（data）と設定（.env）はインストールスクリプトが残す。
 */
import { spawn } from 'node:child_process';
import { createWriteStream, openSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const REPO = 'yuremono/aldustry';
const ASSET = 'app.tar.gz';
const UPDATE_MARK = '=== update';
const DOWNLOAD_PREFIX = `https://github.com/${REPO}/releases/download/`;

export const appHome = () => process.env.ALDUSTRY_HOME || path.join(os.homedir(), '.aldustry');

// 起動したときの版。更新の途中でファイルが入れ替わっても、起動し直すまでは変えない
let started: Promise<string> | null = null;
export function currentVersion(): Promise<string> {
  started ??= fs.readFile(path.join(process.cwd(), 'package.json'), 'utf8').then((t) => String(JSON.parse(t).version));
  return started;
}
void currentVersion();

const parts = (v: string) => v.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
export function isNewer(latest: string, current: string): boolean {
  const a = parts(latest);
  const b = parts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

export interface LatestRelease {
  version: string;
  url: string;
  notes: string;
}

export async function latestRelease(): Promise<LatestRelease | null> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'aldustry-updater' },
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = await res.json();
  const asset = (data.assets ?? []).find((a: { name: string }) => a.name === ASSET);
  const url: string | undefined = asset?.browser_download_url;
  if (!url || !url.startsWith(DOWNLOAD_PREFIX)) return null;
  return { version: String(data.tag_name).replace(/^v/, ''), url, notes: String(data.body ?? '') };
}

/** 新しい版を取り、別のプロセスでインストールし直す。画面はこのあと止まり、終わると起動し直す。 */
export async function startUpdate(release: LatestRelease): Promise<string> {
  const home = appHome();
  const dir = path.join(home, 'update');
  const logs = path.join(home, 'logs');
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
  await fs.mkdir(logs, { recursive: true });

  const tarball = path.join(dir, ASSET);
  const res = await fetch(release.url, { redirect: 'follow', signal: AbortSignal.timeout(120000) });
  if (!res.ok || !res.body) throw new Error(`新しい版を取得できませんでした（HTTP ${res.status}）`);
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(tarball));

  // 動いているアプリのフォルダは入れ替わるので、新しい版のインストールスクリプトを外に取り出して使う
  const win = process.platform === 'win32';
  const script = win ? 'install.ps1' : 'install.sh';
  await new Promise<void>((ok, ng) => {
    const tar = spawn('tar', ['-xzf', tarball, '-C', dir, `app/site-kit/${script}`], { stdio: 'ignore' });
    tar.on('exit', (code) => (code === 0 ? ok() : ng(new Error('インストールスクリプトを取り出せませんでした'))));
    tar.on('error', ng);
  });
  const scriptPath = path.join(dir, 'app', 'site-kit', script);
  if (win) {
    // Windows PowerShell 5.1 が日本語を読めるよう、BOM 付き UTF-8・改行 CRLF にする
    const text = (await fs.readFile(scriptPath, 'utf8')).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\n/g, '\r\n');
    await fs.writeFile(scriptPath, '\uFEFF' + text, 'utf8');
  }
  const logPath = path.join(logs, 'update.log');
  await fs.appendFile(logPath, `\n${UPDATE_MARK} ${release.version} ${new Date().toISOString()}\n`);
  const log = openSync(logPath, 'a');
  // 画面の NODE_ENV=production を受け継ぐと、書き出しに要る部品が入らない
  const env: Record<string, string | undefined> = { ...process.env, NO_LOGIN: '1', NO_OPEN: '1', TARBALL_URL: `file://${tarball}`, TARBALL_PATH: tarball };
  delete env.NODE_ENV;
  const child = win
    ? spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath], { detached: true, stdio: ["ignore", log, log], env: env as NodeJS.ProcessEnv, windowsHide: true })
    : spawn('/bin/bash', [scriptPath], { detached: true, stdio: ["ignore", log, log], env: env as NodeJS.ProcessEnv });
  child.unref();
  return logPath;
}

/** 最後の更新が失敗したか（ログの最後の開始の印より後に ✗ の行があるか） */
export async function lastUpdateFailed(): Promise<string | null> {
  const text = await fs.readFile(path.join(appHome(), 'logs', 'update.log'), 'utf8').catch(() => '');
  const last = text.slice(text.lastIndexOf(UPDATE_MARK));
  const line = last.split('\n').find((l) => l.startsWith('✗'));
  return line ? line.replace(/^✗\s*/, '') : null;
}
