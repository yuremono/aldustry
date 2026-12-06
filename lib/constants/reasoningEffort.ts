/**
 * Reasoning effort levels the agent CLIs accept, named as each CLI names them
 */

export type ReasoningEffort = 'none' | 'low' | 'medium' | 'high' | 'xhigh' | 'max' | 'ultra';

const REASONING_EFFORT_LABELS: Record<ReasoningEffort, string> = {
  none: 'None',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Extra high',
  max: 'Max',
  ultra: 'Ultra',
};

/** 強さの表示名。強さの無いモデルでは空 */
export function getReasoningEffortLabel(effort?: ReasoningEffort): string {
  return effort ? REASONING_EFFORT_LABELS[effort] : '';
}
