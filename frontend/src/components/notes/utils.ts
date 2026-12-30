export type AutosaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error';

export const CATEGORY_COLOR_OPTIONS = [
  { label: 'Flame Orange', value: '#F48037' },
  { label: 'Burnt Amber', value: '#C95F1C' },
  { label: 'Smoke Grey', value: '#5E6064' },
  { label: 'Charcoal', value: '#212121' },
  { label: 'Slate Blue', value: '#4A6274' },
  { label: 'Sage', value: '#5B7364' },
] as const;

export function formatRelativeTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  const time = date.getTime();
  if (Number.isNaN(time)) return '';

  const diffMs = Date.now() - time;
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}
