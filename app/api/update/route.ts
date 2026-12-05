/**
 * GET  /api/update - 今の版と、GitHub に出ている最新の版
 * POST /api/update - 最新の版に更新する（この画面からの操作だけ受け付ける）
 */
import { NextRequest, NextResponse } from 'next/server';
import { currentVersion, isNewer, lastUpdateFailed, latestRelease, startUpdate } from '@/lib/services/update';

export async function GET(request: NextRequest) {
  const current = await currentVersion();
  // ?local=1 は更新を待つ間の確認。GitHub には問い合わせない
  const latest = request.nextUrl.searchParams.has('local') ? null : await latestRelease().catch(() => null);
  return NextResponse.json({
    current,
    latest: latest?.version ?? null,
    notes: latest?.notes ?? '',
    available: !!latest && isNewer(latest.version, current),
    failed: await lastUpdateFailed(),
  });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).host !== request.headers.get('host')) {
    return NextResponse.json({ error: 'この画面からの操作ではありません' }, { status: 403 });
  }
  const current = await currentVersion();
  const latest = await latestRelease().catch(() => null);
  if (!latest || !isNewer(latest.version, current)) {
    return NextResponse.json({ error: '新しい版はありません' }, { status: 409 });
  }
  try {
    const log = await startUpdate(latest);
    return NextResponse.json({ started: true, version: latest.version, log });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
