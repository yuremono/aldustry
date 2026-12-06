/**
 * Reasoning effort chosen for each agent and model.
 * The choice stays with the model across projects, the way OpenCode keeps a variant per model.
 */
import { useCallback, useEffect, useState } from 'react';
import { getReasoningEffortsForModel, normalizeModelId } from '@/lib/constants/cliModels';
import { CODEX_DEFAULT_MODEL } from '@/lib/constants/codexModels';
import type { ReasoningEffort } from '@/lib/constants/reasoningEffort';

const STORAGE_KEY = 'claudable:reasoning-effort';

function readStoredEfforts(): Record<string, string> {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
    return stored && typeof stored === 'object' ? stored : {};
  } catch {
    return {};
  }
}

export function useReasoningEffort(cli: string, model: string) {
  const [storedEfforts, setStoredEfforts] = useState<Record<string, string>>({});

  useEffect(() => {
    setStoredEfforts(readStoredEfforts());
  }, []);

  const levels = getReasoningEffortsForModel(cli, model);
  const modelId = normalizeModelId(cli, model);
  const key = `${cli}:${modelId}`;
  // 既定の Codex（Luna）は xhigh、それ以外は medium
  const initialEffort = cli === 'codex' && modelId === CODEX_DEFAULT_MODEL ? 'xhigh' : 'medium';
  const effort = levels.find(level => level === storedEfforts[key])
    ?? (levels.includes(initialEffort) ? initialEffort : levels[0]);

  const setEffort = useCallback(
    (next: ReasoningEffort | undefined) => {
      const updated = readStoredEfforts();
      if (next) {
        updated[key] = next;
      } else {
        delete updated[key];
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setStoredEfforts(updated);
    },
    [key],
  );

  return { effort, levels, setEffort };
}
