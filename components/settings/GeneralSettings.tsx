/**
 * General Settings Component
 * Project general settings tab
 */
import React, { useEffect, useMemo, useState } from 'react';
import { validateProjectName } from '@/lib/utils';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? '';

interface GeneralSettingsProps {
  projectId: string;
  projectName: string;
  projectDescription?: string | null;
  onProjectUpdated?: (update: { name: string; description?: string | null }) => void;
}

type StatusMessage = { type: 'success' | 'error'; text: string } | null;

export function GeneralSettings({
  projectId,
  projectName,
  projectDescription = '',
  onProjectUpdated,
}: GeneralSettingsProps) {
  const [name, setName] = useState(projectName);
  const [description, setDescription] = useState(projectDescription ?? '');
  const [originalName, setOriginalName] = useState(projectName);
  const [originalDescription, setOriginalDescription] = useState(projectDescription ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<StatusMessage>(null);

  useEffect(() => {
    setName(projectName);
    setOriginalName(projectName);
  }, [projectName]);

  useEffect(() => {
    const nextDescription = projectDescription ?? '';
    setDescription(nextDescription);
    setOriginalDescription(nextDescription);
  }, [projectDescription]);

  useEffect(() => {
    if (status?.type === 'success') {
      const timeout = window.setTimeout(() => setStatus(null), 3000);
      return () => window.clearTimeout(timeout);
    }
    return undefined;
  }, [status]);

  const normalizedName = useMemo(() => name.trim(), [name]);
  const normalizedDescription = useMemo(() => description.trim(), [description]);
  const normalizedOriginalName = useMemo(() => originalName.trim(), [originalName]);
  const normalizedOriginalDescription = useMemo(
    () => (originalDescription ?? '').trim(),
    [originalDescription]
  );

  const isProjectScoped = Boolean(projectId && projectId !== 'global-settings');
  const isDirty =
    normalizedName !== normalizedOriginalName ||
    normalizedDescription !== normalizedOriginalDescription;
  const isSaveDisabled =
    !isProjectScoped ||
    isSaving ||
    !normalizedName ||
    !validateProjectName(normalizedName) ||
    !isDirty;

  const handleSave = async () => {
    if (isSaveDisabled) return;
    setIsSaving(true);
    setStatus(null);

    try {
      const response = await fetch(`${API_BASE}/api/projects/${projectId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: normalizedName,
          description: normalizedDescription || null,
        }),
      });

      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        const message =
          payload?.error ||
          payload?.message ||
          payload?.detail ||
          'サイトの設定を更新できませんでした。';
        throw new Error(message);
      }

      const updated = payload?.data ?? payload ?? {};
      const updatedName =
        typeof updated.name === 'string' && updated.name.trim()
          ? updated.name.trim()
          : normalizedName;
      const updatedDescriptionRaw =
        typeof updated.description === 'string' ? updated.description : normalizedDescription;
      const updatedDescription = (updatedDescriptionRaw ?? '').trim();

      setName(updatedName);
      setDescription(updatedDescription);
      setOriginalName(updatedName);
      setOriginalDescription(updatedDescription);
      onProjectUpdated?.({
        name: updatedName,
        description: updatedDescription || null,
      });

      setStatus({ type: 'success', text: '変更を保存しました。' });
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : '変更の保存中に問題が起きました。';
      setStatus({ type: 'error', text: message });
    } finally {
      setIsSaving(false);
    }
  };

  const nameError =
    normalizedName && !validateProjectName(normalizedName)
      ? 'サイト名は1〜50文字で入力してください。日本語、英数字、空白、中点、丸括弧、ハイフン、アンダースコアが使えます。'
      : null;

  return (
    <div className="p-6 space-y-6">
      <div>
        {!isProjectScoped ? (
          <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
            サイトを選ぶと全体の設定を編集できます。
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">サイト名</label>
              <input
                type="text"
                value={name}
                onChange={event => {
                  setName(event.target.value);
                  if (status?.type) setStatus(null);
                }}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                placeholder="サイト名を入力"
              />
              {nameError && (
                <p className="mt-2 text-sm text-red-600">
                  {nameError}
                </p>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">サイト ID</label>
              <input
                type="text"
                value={projectId}
                disabled
                className="w-full cursor-not-allowed rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-gray-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">説明</label>
              <textarea
                value={description}
                onChange={event => {
                  setDescription(event.target.value);
                  if (status?.type) setStatus(null);
                }}
                rows={4}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                placeholder="サイトの説明を書いてください…"
              />
            </div>

            {status && (
              <div
                className={`rounded-lg px-4 py-3 text-sm ${
                  status.type === 'success'
                    ? 'border border-green-200 bg-green-50 text-green-700'
                    : 'border border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {status.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={handleSave}
                disabled={isSaveDisabled}
                className="rounded-lg bg-gray-900 px-4 py-2 text-white transition-colors hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving ? '保存しています…' : '変更を保存'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
