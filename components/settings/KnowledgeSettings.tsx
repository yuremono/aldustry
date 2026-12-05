/**
 * Project Knowledge & Custom Instructions Settings Tab
 * Persists per-project guidelines automatically injected into every AI prompt.
 */
"use client";
import React, { useEffect, useState } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? '';

interface KnowledgeSettingsProps {
  projectId: string;
}

export function KnowledgeSettings({ projectId }: KnowledgeSettingsProps) {
  const [instructions, setInstructions] = useState('');
  const [savedInstructions, setSavedInstructions] = useState('');
  const [knowledgeFile, setKnowledgeFile] = useState<string | null>(null);
  const [knowledgeFileContent, setKnowledgeFileContent] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    fetch(`${API_BASE}/api/projects/${projectId}/instructions`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const text = typeof data.customInstructions === 'string' ? data.customInstructions : '';
        setInstructions(text);
        setSavedInstructions(text);
        setKnowledgeFile(typeof data.knowledgeFile === 'string' ? data.knowledgeFile : null);
        setKnowledgeFileContent(typeof data.knowledgeFileContent === 'string' ? data.knowledgeFileContent : '');
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const isDirty = instructions.trim() !== savedInstructions.trim();

  const handleSave = async () => {
    if (isSaving || !isDirty) return;
    setIsSaving(true);
    setStatus(null);
    try {
      const response = await fetch(`${API_BASE}/api/projects/${projectId}/instructions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customInstructions: instructions }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.error || '指示を保存できませんでした');
      }
      const data = await response.json();
      const persisted = typeof data.customInstructions === 'string' ? data.customInstructions : instructions.trim();
      setInstructions(persisted);
      setSavedInstructions(persisted);
      setStatus({ type: 'success', text: 'プロジェクトの知識を保存しました。今後の依頼に自動で反映されます。' });
      setTimeout(() => setStatus(null), 3000);
    } catch (error) {
      setStatus({
        type: 'error',
        text: error instanceof Error ? error.message : '指示を保存できませんでした',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-1">プロジェクトの知識</h3>
        <p className="text-sm text-gray-500">
          このサイトのすべての AI への依頼に、カスタム指示・ブランドのルール・構成の制約・API の資料を自動で添えます。
        </p>
      </div>

      {isLoading ? (
        <div className="text-sm text-gray-500 py-4">プロジェクトの知識を読み込んでいます…</div>
      ) : (
        <>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700" htmlFor="project-knowledge-textarea">
              カスタム指示
            </label>
            <textarea
              id="project-knowledge-textarea"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={8}
              placeholder="例: 必ず厳密な TypeScript を使う、画面の文言は日本語、Tailwind のグレーと黒を基調にする、コンポーネントは 200 行以内にする。"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500/40 font-mono"
            />
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>{instructions.length} / 16,000 文字</span>
              <button
                type="button"
                onClick={handleSave}
                disabled={!isDirty || isSaving}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-gray-900 text-white hover:bg-gray-700 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors"
              >
                {isSaving ? '保存しています…' : '知識を保存'}
              </button>
            </div>
          </div>

          {status && (
            <div
              className={`rounded-lg px-4 py-3 text-sm border ${
                status.type === 'success'
                  ? 'bg-green-50 border-green-200 text-green-700'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {status.text}
            </div>
          )}

          {knowledgeFile && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-700">
                  リポジトリの知識ファイルが見つかりました: <code className="font-mono">{knowledgeFile}</code>
                </span>
                <span className="text-[11px] text-gray-500">自動で含める</span>
              </div>
              <pre className="max-h-40 overflow-y-auto text-xs font-mono text-gray-600 whitespace-pre-wrap">
                {knowledgeFileContent}
              </pre>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default KnowledgeSettings;
