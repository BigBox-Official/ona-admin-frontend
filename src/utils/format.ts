import { AdminUserEntity } from '../sdk/ona-api';

/** "+2348031234567" as "+234 803 123 4567"; anything else as it is. */
export function formatPhone(phone: string | null | undefined): string | null {
  return phone ? phone.replace(/^\+234(\d{3})(\d{3})(\d{4})$/, '+234 $1 $2 $3') : null;
}

/** Initials for an avatar: "Ife Adebayo" is "IA". Titles don't count. */
export function initialsOf(name: string | null | undefined): string {
  if (!name) return '—';
  return name.replace(/^(Mr|Mrs|Dr|Pastor|Alhaji)\.?\s+/i, '').split(/\s+/).filter(Boolean).map((word) => word[0]).slice(0, 2).join('').toUpperCase();
}

/** What an account is called on screen: its name, or what's left to identify it. Purged accounts have nothing. */
export function accountName(user: Pick<AdminUserEntity, 'name' | 'email' | 'phone' | 'status'>): string {
  if (user.name) return user.name;
  if (user.status === 'purged') return 'Purged account';
  return user.email ?? formatPhone(user.phone) ?? 'No name yet';
}

export const PROVIDER_LABELS: Record<string, string> = { apple: 'Apple', google: 'Google', phone: 'Phone' };
export const ROLE_LABELS: Record<string, string> = { owner: 'Owner', cohost: 'Co-host', planner: 'Planner', contributor: 'Contributor' };
export const PLATFORM_LABELS: Record<string, string> = { ios: 'iOS', android: 'Android', web: 'Web' };

export const USER_STATUS: Record<string, { tone: string; label: string }> = {
  active: { tone: 'ok', label: 'Active' }, suspended: { tone: 'blue', label: 'Suspended' },
  deleted: { tone: 'warn', label: 'Deleted' }, purged: { tone: 'grey', label: 'Purged' },
};

export const WEDDING_STATUS: Record<string, { tone: string; label: string }> = {
  active: { tone: 'ok', label: 'Active' }, suspended: { tone: 'blue', label: 'Suspended' }, offline: { tone: 'warn', label: 'Offline' },
};

export const KIND_LABELS: Record<string, string> = {
  traditional: 'Traditional engagement', white: 'White wedding', civil: 'Civil ceremony', nikah: 'Nikah', reception: 'Reception', other: 'Event',
};

/** An event's name: the couple's own, or what its kind is called. */
export function eventName(invitation: { name: string | null; kind: string }): string {
  return invitation.name || KIND_LABELS[invitation.kind] || 'Event';
}

export const SIDE_LABELS: Record<string, string> = { bride: 'Bride’s', groom: 'Groom’s', both: 'Both' };
export const SOURCE_LABELS: Record<string, string> = { host: 'Host', contributor: 'Contributor', open_link: 'Open link', import: 'Import' };
export const DIET_LABELS: Record<string, string> = {
  vegetarian: 'Vegetarian', vegan: 'Vegan', halal: 'Halal', kosher: 'Kosher', gluten_free: 'Gluten-free', dairy_free: 'Dairy-free',
  nut_allergy: 'Nut allergy', shellfish_allergy: 'Shellfish allergy', other: 'Other',
};
export const RETENTION_LABELS: Record<string, string> = {
  three_months: 'Deleted 3 months after', six_months: 'Deleted 6 months after', one_year: 'Deleted a year after', keep: 'Kept',
};
export const DESIGN_LABELS: Record<string, string> = { classic: 'Classic', heirloom: 'Heirloom', signature: 'Signature' };
export const PROVIDER_PAYMENT_LABELS: Record<string, string> = {
  admin: 'Given by an admin', apple: 'App Store', google: 'Google Play', paystack: 'Paystack', flutterwave: 'Flutterwave', stripe: 'Stripe',
};
export const KEEPSAKE_STATUS: Record<string, { tone: string; label: string }> = {
  ready: { tone: 'ok', label: 'Ready' }, failed: { tone: 'plum', label: 'Failed' }, expired: { tone: 'grey', label: 'Expired' },
  making: { tone: 'warn', label: 'Making' }, queued: { tone: 'warn', label: 'Queued' },
};

const CURRENCY_SYMBOLS: Record<string, string> = { NGN: '₦', USD: '$', GBP: '£', EUR: '€', CAD: 'CA$', GHS: 'GH₵', KES: 'KSh ', ZAR: 'R' };

// Digits after the point in a currency's major unit, as ona-api counts them (its `money.ts`): most have two.
const ZERO_DECIMAL = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);
const THREE_DECIMAL = new Set(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']);

/** How many minor units make one major unit: 100 for NGN, 1 for UGX, 1000 for KWD. */
export function minorPerMajor(currency: string): number {
  const code = currency.toUpperCase();
  return ZERO_DECIMAL.has(code) ? 1 : THREE_DECIMAL.has(code) ? 1000 : 100;
}

/** What an admin typed ("6,000" or "10.50") as minor units; NaN when it isn't a number. Whole units in, minor units out. */
export function toMinorUnits(typed: string, currency: string): number {
  return Math.round(parseFloat(typed.replace(/,/g, '')) * minorPerMajor(currency));
}

/** An amount in minor units (kobo, cents) as money: 600000 NGN is "₦6,000". */
export function formatMoney(minor: number, currency: string): string {
  const per = minorPerMajor(currency);
  const value = minor / per;
  const digits = Math.log10(per);
  const text = value.toLocaleString('en-GB', { minimumFractionDigits: value % 1 ? digits : 0, maximumFractionDigits: digits });
  return (CURRENCY_SYMBOLS[currency] ?? `${currency} `) + text;
}
