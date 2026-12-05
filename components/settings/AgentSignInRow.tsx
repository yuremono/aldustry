"use client";
/**
 * Sign-in line on an agent card in Settings → AI Agents
 */
import { useState } from 'react';
import type { AgentAuthStatus, AgentSignIn } from '@/types/cli';

const LABELS = {
  account: {
    checking: 'ログインを確認しています…',
    signedIn: 'ログイン済み',
    signedOut: '未ログイン',
    start: 'ログイン',
    change: 'アカウントを切り替え',
  },
  // ログインは公式の手順で済ませ、この画面はログイン情報に触れない
  external: {
    checking: 'ログインを確認しています…',
    signedIn: 'ログイン済み',
    signedOut: '未ログイン',
    start: '',
    change: '',
  },
  providers: {
    checking: 'プロバイダーを確認しています…',
    signedIn: '接続済み',
    signedOut: '接続されていません',
    start: '接続',
    change: '管理',
  },
};

type Labels = (typeof LABELS)[keyof typeof LABELS];

interface AgentSignInRowProps {
  // account signs the agent in, providers connects OpenCode's model providers
  kind: keyof typeof LABELS;
  status?: AgentAuthStatus;
  signIn?: AgentSignIn | null;
  checking: boolean;
  onSignIn: () => void;
  onCancel?: () => void;
  onSubmitCode?: (code: string) => Promise<void>;
}

function describeStatus(labels: Labels, status: AgentAuthStatus | undefined, checking: boolean): string {
  if (checking) {
    return labels.checking;
  }
  if (status?.signedIn) {
    return status.detail ? `${labels.signedIn} · ${status.detail}` : labels.signedIn;
  }
  return status?.error ? 'ログイン状態を取得できません' : labels.signedOut;
}

export default function AgentSignInRow({
  kind,
  status,
  signIn,
  checking,
  onSignIn,
  onCancel,
  onSubmitCode,
}: AgentSignInRowProps) {
  const labels = LABELS[kind];
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  if (kind === 'external') {
    return (
      <div className="mt-2 text-xs text-gray-600">
        <p>{describeStatus(labels, status, checking)}</p>
        {!checking && !status?.signedIn ? (
          <p className="mt-1 text-gray-500">
            ターミナルで <code>claude</code> と入力し、表示に従ってログインしてください。ログインが済んだら、この画面を開き直します。
          </p>
        ) : null}
      </div>
    );
  }

  const submitCode = async () => {
    setSubmitting(true);
    try {
      await onSubmitCode?.(code.trim());
      setCode('');
    } finally {
      setSubmitting(false);
    }
  };

  if (signIn?.state === 'waiting') {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-xs text-gray-600">
          <span className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin flex-shrink-0" />
          <span className="truncate">ブラウザで続けてください</span>
        </div>
        {signIn.needsCode && onSubmitCode && (
          <div className="flex items-center gap-2">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="表示されたコードを貼り付け"
              aria-label="ログインページのコード"
              autoComplete="off"
              className="w-full min-w-0 px-3 py-1 text-xs border border-gray-200 rounded-full bg-transparent text-gray-700 focus:outline-none focus:border-gray-400"
            />
            <button
              type="button"
              onClick={submitCode}
              disabled={submitting || !code.trim()}
              className="flex-shrink-0 px-3 py-1 text-xs font-medium bg-gray-900 hover:bg-gray-800 text-white rounded-full transition-colors disabled:opacity-50"
            >
              送信
            </button>
          </div>
        )}
        <div className="flex items-center gap-3 text-xs">
          {signIn.url && (
            <a
              href={signIn.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-600 hover:text-brand-700 transition-colors"
            >
              ログインページを開く
            </a>
          )}
          <button type="button" onClick={onCancel} className="text-gray-600 hover:text-gray-900 transition-colors">
            キャンセル
          </button>
        </div>
      </div>
    );
  }

  const signedIn = status?.signedIn === true;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 text-xs text-gray-600">
          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${signedIn ? 'bg-green-500' : 'bg-gray-300'}`} />
          <span className="truncate" title={status?.error ?? status?.detail}>
            {describeStatus(labels, status, checking)}
          </span>
        </div>
        {signedIn ? (
          <button
            type="button"
            onClick={onSignIn}
            className="flex-shrink-0 px-3 py-1 text-xs font-medium border border-gray-200/50 rounded-full bg-transparent hover:bg-gray-50 hover:border-gray-300/50 text-gray-700 transition-colors"
          >
            {labels.change}
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="flex-shrink-0 px-3 py-1 text-xs font-medium bg-gray-900 hover:bg-gray-800 text-white rounded-full transition-colors"
          >
            {labels.start}
          </button>
        )}
      </div>
      {signIn?.state === 'failed' && (
        <p className="text-xs text-red-600 line-clamp-2" title={signIn.error}>
          {signIn.error}
        </p>
      )}
    </div>
  );
}
