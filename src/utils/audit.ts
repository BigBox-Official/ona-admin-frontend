import { AuditLogEntity } from '../sdk/ona-api';
import { formatMoney, PROVIDER_PAYMENT_LABELS } from './format';

export const AUDIT_ACTIONS: Record<string, string> = {
  export: 'Export', parties_merged: 'Duplicates merged', retention_purge: 'Guests deleted (retention)',
  account_export: 'Download everything', keepsake: 'Keepsake', keepsake_photo: 'Keepsake photo', member_reinvited: 'Member invited again', admin: 'Admin',
};

export const AUDIT_OPERATIONS: Record<string, string> = {
  'user.role_changed': 'Role changed', 'user.admin_password_reset': 'Admin password reset', 'user.admin_2fa_reset': 'Two-step reset',
  'user.recovery_code_used': 'Recovery code used', 'user.suspended': 'Account suspended', 'user.unsuspended': 'Suspension lifted',
  'user.signed_out': 'Signed out everywhere', 'user.session_revoked': 'Device signed out', 'user.deleted': 'Account deleted',
  'wedding.suspended': 'Wedding suspended', 'wedding.unsuspended': 'Wedding suspension lifted', 'wedding.guests_viewed': 'Guest list viewed',
  'keepsake_price.set': 'Keepsake price set', 'keepsake_price.removed': 'Keepsake price removed',
  'payment_currency.set': 'Payment provider chosen', 'payment_currency.removed': 'Payment provider back to default',
  'wedding.keepsake_granted': 'Keepsake design unlocked', 'wedding.keepsake_refund_requested': 'Keepsake refund requested', 'wedding.keepsake_refunded': 'Keepsake design locked again',
  'music.created': 'Track added', 'music.updated': 'Track changed', 'music.deleted': 'Track deleted',
  'notice.created': 'Notice created', 'notice.updated': 'Notice changed', 'notice.activated': 'Notice turned on', 'notice.deactivated': 'Notice turned off', 'notice.deleted': 'Notice deleted',
  'contact.status_changed': 'Message status changed', 'contact.deleted': 'Message deleted',
  'maintenance.on': 'Maintenance mode on', 'maintenance.off': 'Maintenance mode off', 'app_version.set': 'App versions changed',
  'nudges.on': 'Reminder emails turned on', 'nudges.off': 'Reminder emails turned off',
};

/** What happened, in words: "Account suspended", or "Export" for the actions that have no operation. */
export function auditTitle(entry: AuditLogEntity): string {
  return entry.operation ? (AUDIT_OPERATIONS[entry.operation] ?? entry.operation) : (AUDIT_ACTIONS[entry.action] ?? entry.action);
}

const providerName = (value: unknown): string => PROVIDER_PAYMENT_LABELS[String(value)] ?? String(value);

/** A list in `meta` as words ("title, version"). Anything that isn't a list is shown as it is, never thrown on. */
const words = (value: unknown): string => (Array.isArray(value) ? value.join(', ') : value == null ? '' : String(value));

/** A human sentence for `meta`. Plain text; never includes anything the admin shouldn't see (the API never sends it). */
export function auditSentence(entry: AuditLogEntity): string {
  try {
    return sentenceOf(entry);
  } catch {
    // `meta` is free-form JSON, and older or newer entries may not have the shape this expects. A row must never stop the table
    // (and the pager under it) from drawing, so say nothing: the drawer shows the raw `meta`.
    return '';
  }
}

function sentenceOf(entry: AuditLogEntity): string {
  const m = entry.meta ?? {};
  const plural = (n: unknown, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  switch (entry.operation ?? entry.action) {
    case 'export': return `“${m['preset']}” preset · ${m['count']} ${m['rows'] === 'person' ? 'people' : 'parties'} · ${m['invitation'] ?? 'all events'}${m['contacts'] ? ' · with contacts' : ''}`;
    case 'parties_merged': return 'Merged two parties (the one that replied survives)';
    case 'retention_purge': return `${m['parties']} parties deleted · list emailed to ${plural(m['emailedTo'], 'host', 'hosts')}${m['overdueDays'] ? ` · ${m['overdueDays']} days late` : ''}`;
    case 'account_export': return plural(m['weddings'], 'wedding', 'weddings');
    case 'member_reinvited': return 'Invited again: the old member was removed and a new one added';
    case 'keepsake': return `${plural(m['invitations'], 'event', 'events')} · ${words(m['include'])} · ${String(m['size'] ?? '').toUpperCase()}`;
    // One entry per look now carries `total` (how many parties it could reach); entries from before carry `parties` on the page.
    case 'wedding.guests_viewed': return `${m['total'] !== undefined ? plural(m['total'], 'party', 'parties') + ' in the list' : plural(m['parties'], 'party', 'parties') + ' on the page'}${m['searched'] ? ' · searched' : ''}${m['includeRemoved'] ? ' · with removed' : ''}`;
    case 'user.suspended': case 'wedding.suspended': return `“${m['reason']}”`;
    case 'user.role_changed': return `${m['from']} → ${m['to']}${m['temporaryPassword'] ? ' · temporary password made' : ''}${m['passwordRemoved'] ? ' · admin password removed' : ''}`;
    case 'user.admin_password_reset': return m['by'] === 'script' ? 'Set from the server script' : `${plural(m['sessions'] ?? 0, 'session', 'sessions')} ended`;
    case 'user.admin_2fa_reset': return `${plural(m['sessions'] ?? 0, 'session', 'sessions')} ended`;
    case 'user.recovery_code_used': return `${m['recoveryCodesLeft']} recovery codes left`;
    case 'user.signed_out': return plural(m['sessions'] ?? 0, 'device', 'devices');
    case 'user.session_revoked': return 'One device';
    case 'keepsake_price.set': return `${m['design']} · ${m['currency']} · ${m['amount']}`;
    case 'keepsake_price.removed': return `${m['design']} · ${m['currency']}`;
    case 'payment_currency.set': return `${m['currency']}: ${m['from'] ? `${providerName(m['from'])} → ` : m['from'] === null ? 'default → ' : ''}${providerName(m['provider'])}`;
    case 'payment_currency.removed': return `${m['currency']} back to the default${m['from'] ? ` (was ${providerName(m['from'])})` : ''}`;
    case 'wedding.keepsake_granted': return `${m['design']} unlocked`;
    case 'wedding.keepsake_refund_requested': return `${m['design']} · ${formatMoney(Number(m['amount']), String(m['currency']))} from ${providerName(m['provider'])}${m['partial'] ? ' · part of the payment' : ''}`;
    case 'wedding.keepsake_refunded': return `${m['design']} locked again`;
    case 'music.created': case 'music.deleted': return `${m['title']}`;
    case 'notice.created': return `“${m['title']}”${m['active'] === undefined ? '' : m['active'] ? ' · turned on' : ' · saved, off'}`;
    case 'notice.updated': return `“${m['title']}”: ${words(m['fields'])}${m['shownAgain'] ? ' · shown again to everyone' : ''}`;
    case 'notice.activated': case 'notice.deactivated': case 'notice.deleted': return `“${m['title']}”`;
    case 'contact.status_changed': return `${m['from']} → ${m['to']}`;
    case 'contact.deleted': return `${m['topic']} message${m['status'] ? ` · was ${m['status']}` : ''}`;
    case 'maintenance.on': return `“${m['message']}”`;
    case 'maintenance.off': return 'Apps back to normal';
    case 'nudges.on': return '“Bring them back” emails can go out';
    case 'nudges.off': return '“Bring them back” emails stopped';
    case 'app_version.set': {
      const from = (m['from'] ?? {}) as Record<string, unknown>, to = (m['to'] ?? {}) as Record<string, unknown>;
      return `${m['platform'] === 'ios' ? 'iPhone' : 'Android'}: latest ${from['latest'] ?? '—'} → ${to['latest']}, required ${from['required'] ?? '—'} → ${to['required']}`;
    }
    case 'music.updated': return `Changed: ${words(m['fields'])}`;
    default: return '';
  }
}
