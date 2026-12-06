/**
 * Generate a unique project ID
 */
export function generateProjectId(): string {
  return `project-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Validate project name
 */
export function validateProjectName(name: string): boolean {
  return /^[\p{L}\p{M}\p{N}々・ー（）() _　-]{1,50}$/u.test(name.normalize('NFC'));
}
