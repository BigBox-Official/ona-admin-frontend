const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "3 min ago", "5 h ago", "12 days ago", then the date: how the prototype writes times. */
export function relativeTime(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '—';
  const age = now - new Date(iso).getTime();
  if (age < MINUTE) return 'just now';
  if (age < HOUR) return `${Math.round(age / MINUTE)} min ago`;
  if (age < DAY) return `${Math.round(age / HOUR)} h ago`;
  if (age < 30 * DAY) {
    const days = Math.round(age / DAY);
    return `${days} day${days === 1 ? '' : 's'} ago`;
  }
  return shortDate(iso);
}

/** "10 Nov 2026". */
export function shortDate(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}
