"use client";
import { useEffect, useState } from 'react';

type Info = { current: string; latest: string | null; available: boolean; failed: string | null };

/** 新しい版が出ていたら知らせ、押すと更新する。更新中は画面が止まるので、戻るまで待って読み込み直す。 */
export default function UpdateBanner() {
  const [info, setInfo] = useState<Info | null>(null);
  const [state, setState] = useState<'idle' | 'updating' | 'error'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/update').then((r) => r.json()).then(setInfo).catch(() => {});
  }, []);

  const update = async () => {
    setState('updating');
    try {
      const res = await fetch('/api/update', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '更新できませんでした');
    } catch (error) {
      setState('error');
      setMessage(error instanceof Error ? error.message : String(error));
      return;
    }
    // インストールには数分かかる。画面が止まって新しい版で戻るのを待つ
    const target = info?.latest;
    const started = Date.now();
    const timer = setInterval(async () => {
      try {
        const now: Info = await (await fetch('/api/update?local=1', { cache: 'no-store' })).json();
        if (now.current === target) { clearInterval(timer); location.reload(); }
        if (now.failed) {
          clearInterval(timer);
          setState('error');
          setMessage(`更新できませんでした（${now.failed}）。前の版のまま使えます。`);
        }
      } catch {}
      if (Date.now() - started > 20 * 60 * 1000) {
        clearInterval(timer);
        setState('error');
        setMessage('更新が終わりませんでした。~/.aldustry/logs/update.log を Claude Code に見せて相談してください。');
      }
    }, 5000);
  };

  if (!info?.available) return null;
  return (
    <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-md">
      {state === 'idle' && (
        <span className="flex items-center gap-3">
          新しい版（{info.latest}）があります
          <button onClick={update} className="rounded-md bg-gray-900 px-3 py-1.5 text-white hover:bg-gray-700">更新する</button>
        </span>
      )}
      {state === 'updating' && <span>更新しています。数分かかります。この画面は閉じずにお待ちください。</span>}
      {state === 'error' && <span className="text-red-700">{message}</span>}
    </div>
  );
}
