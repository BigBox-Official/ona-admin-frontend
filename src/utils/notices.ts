import { AdminNoticeEntity } from '../sdk/ona-api';

export type NoticeKind = AdminNoticeEntity['kind'];
export type NoticeStatus = AdminNoticeEntity['status'];

/** The four types: label, badge colour (the status palette, never red) and the one-line hint in the editor. */
export const NOTICE_KINDS: { key: NoticeKind; label: string; tone: string; hint: string }[] = [
  { key: 'info', label: 'Info', tone: 'blue', hint: 'Everyday news and tips.' },
  { key: 'good', label: 'Good news', tone: 'ok', hint: 'Something new or better.' },
  { key: 'heads', label: 'Heads-up', tone: 'warn', hint: 'Planned maintenance, delays, things to plan around.' },
  { key: 'important', label: 'Important', tone: 'admin', hint: 'Opens as a sheet the first time, then stays as a banner. Use rarely.' },
];

export const NOTICE_STATUS: Record<NoticeStatus, { label: string; tone: string }> = {
  live: { label: 'Live', tone: 'ok' },
  scheduled: { label: 'Scheduled', tone: 'blue' },
  off: { label: 'Off', tone: 'grey' },
  ended: { label: 'Ended', tone: 'grey' },
};

/** The four screens a notice can open in the app (`app:` + key). */
export const NOTICE_SCREENS: { key: string; label: string }[] = [
  { key: 'keepsake', label: 'Guest book keepsake' },
  { key: 'notifications', label: 'Notification settings' },
  { key: 'account', label: 'Account' },
  { key: 'help', label: 'Help' },
];

export const kindOf = (kind: NoticeKind) => NOTICE_KINDS.find((k) => k.key === kind) ?? NOTICE_KINDS[0];

/** "All apps", "iPhone · Web", plus ", also before sign-in". */
export function noticeWhere(notice: Pick<AdminNoticeEntity, 'platforms' | 'beforeSignIn'>): string {
  const names: Record<string, string> = { ios: 'iPhone', android: 'Android', web: 'Web' };
  const list = notice.platforms.length === 3 ? 'All apps' : notice.platforms.map((p) => names[p] ?? p).join(' · ');
  return list + (notice.beforeSignIn ? ', also before sign-in' : '');
}

/** "3 hours" or "2 days": the snooze as an admin would say it. */
export function snoozeText(hours: number | null | undefined): string {
  const h = hours ?? 0;
  if (h > 0 && h % 24 === 0) { const d = h / 24; return `${d} ${d === 1 ? 'day' : 'days'}`; }
  return `${h} ${h === 1 ? 'hour' : 'hours'}`;
}

export function dismissText(notice: Pick<AdminNoticeEntity, 'dismiss' | 'snoozeHours'>): string {
  if (notice.dismiss === 'never') return 'Can’t be dismissed';
  if (notice.dismiss === 'forever') return 'Dismiss for good';
  return `Comes back after ${snoozeText(notice.snoozeHours)}`;
}

/** "x.y.z" with numbers only, the way the API wants versions. */
export const isVersion = (value: string): boolean => /^\d+\.\d+\.\d+$/.test(value);

/** Negative when a is older than b, positive when newer, 0 when equal. Both must be x.y.z. */
export function compareVersions(a: string, b: string): number {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

// ---- Lagos time (UTC+1, no daylight saving). The admin types and reads Lagos time; the API takes and sends UTC. ----
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

/** A UTC time as the value of a `datetime-local` box in Lagos time: "2026-11-29T02:00". */
export const toLagosInput = (iso: string | null | undefined): string => (iso ? new Date(new Date(iso).getTime() + LAGOS_OFFSET_MS).toISOString().slice(0, 16) : '');

/** What was typed into a `datetime-local` box (Lagos time) as UTC; null when empty or unreadable. */
export function fromLagosInput(value: string): string | null {
  if (!value) return null;
  const at = Date.parse(`${value}:00+01:00`);
  return Number.isNaN(at) ? null : new Date(at).toISOString();
}

/** "29 Nov, 02:00" in Lagos time. */
export const lagosWhen = (iso: string): string =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
