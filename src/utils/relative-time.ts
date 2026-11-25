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

/** "in 23 h", "in 3 days", or "expired": how long until a time in the future. */
export function timeUntil(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '—';
  const left = new Date(iso).getTime() - now;
  if (left <= 0) return 'expired';
  if (left < HOUR) return `in ${Math.max(1, Math.round(left / MINUTE))} min`;
  if (left < DAY) return `in ${Math.round(left / HOUR)} h`;
  const days = Math.round(left / DAY);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

/** "10 Nov, 11:30": a time of day, in UTC (the API's own). */
export function shortDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
}

/** An event date ("2027-06-12", no time zone) as "Sat, 12 Jun 2027". */
export function dayDate(day: string | null | undefined): string {
  if (!day) return '—';
  const full = day.length === 7 ? `${day}-01` : day;
  return new Date(`${full}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** "12 Jun 2027": the same without the weekday. */
export function dayDateShort(day: string | null | undefined): string {
  return dayDate(day).replace(/^\w+, /, '');
}
