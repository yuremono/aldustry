/**
 * 外のサイトから Aldustry を操作されないようにする。
 * - Host が自分の Mac・PC（localhost・127.0.0.1・::1）でない呼び出しは断る（DNS rebinding 対策）
 * - API を書き換える呼び出し（GET 以外）は、Aldustry の画面から来たものだけ受け付ける。
 *   Origin の無い呼び出し（インストーラーの curl など、この機械の中のプログラム）は通す
 */
import { NextRequest, NextResponse } from 'next/server';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const hostname = (host: string) => host.replace(/:\d+$/, '').toLowerCase();

export function middleware(request: NextRequest) {
  const host = request.headers.get('host') ?? '';
  if (!LOCAL_HOSTS.has(hostname(host))) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  if (request.nextUrl.pathname.startsWith('/api/') && !SAFE_METHODS.has(request.method)) {
    const origin = request.headers.get('origin');
    const site = request.headers.get('sec-fetch-site');
    let sameOrigin: boolean;
    if (origin) {
      try {
        sameOrigin = new URL(origin).host === host;
      } catch {
        sameOrigin = false;
      }
    } else {
      sameOrigin = !site || site === 'same-origin' || site === 'none';
    }
    if (!sameOrigin) {
      return NextResponse.json({ error: 'この画面からの操作ではありません' }, { status: 403 });
    }
  }

  return NextResponse.next();
}
