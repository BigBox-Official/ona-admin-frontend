import { AdminSessionEntity, AdminUserDetailEntity, DeletionPreviewWeddingEntity } from '../../../sdk/ona-api';
import { formatPhone, ROLE_LABELS } from '../../../utils/format';

export type AccountAction =
  | 'promote' | 'demote' | 'reset-password' | 'reset-two-step' | 'sign-out' | 'suspend' | 'unsuspend' | 'delete' | 'revoke';

export interface ActionConfig {
  title: string;
  sub?: string;
  /** Lines under "What happens". `**bold**` is bold. */
  effects: string[];
  /** A plain sentence instead of effects (the one-device sign-out). */
  note?: string;
  /** The audit operation it logs as. */
  operation: string | null;
  confirmLabel: string;
  danger?: boolean;
  /** Nothing to confirm: the dialog only explains (an account that can't be made an admin yet). */
  noCancel?: boolean;
}

/**
 * The words of every confirmation on an account: what will happen, in the API's terms (docs/ADMIN-API.md §4 Accounts),
 * copy from DESIGN §19.19 and the prototype. Each ends with "Logged as `operation` with your name."
 */
export function actionConfig(
  action: AccountAction, user: AdminUserDetailEntity, extra: { session?: AdminSessionEntity | null; preview?: DeletionPreviewWeddingEntity[] | null },
): ActionConfig {
  const name = user.name ?? user.email ?? formatPhone(user.phone) ?? 'this account';
  const signIn = user.email ?? formatPhone(user.phone);
  const devices = user.sessions.length;

  switch (action) {
    case 'promote':
      if (!signIn) {
        return {
          title: 'Add an email or phone number first', effects: [], operation: null, confirmLabel: 'OK', noCancel: true,
          note: `${name} needs an email or phone number on their account to sign in to Ona Admin.`,
        };
      }
      return {
        title: `Make ${name} an admin?`, operation: 'user.role_changed',
        confirmLabel: user.adminPassword.state === 'none' ? 'Make admin and create password' : 'Make admin',
        effects: [
          'They can see **all platform data**: every account, wedding and guest list, with contacts.',
          'They can suspend, delete and promote others, and change the music library.',
          user.adminPassword.state === 'none'
            ? 'Ona makes a **temporary password** for them. You’ll see it once, on the next step; they replace it at first sign-in.'
            : 'They already have an admin password.',
          `They sign in to Ona Admin with **${signIn}** and that password. Their app sign-in doesn’t change.`,
        ],
      };

    case 'demote':
      return {
        title: `Remove ${name} as admin?`, operation: 'user.role_changed', confirmLabel: 'Remove admin', danger: true,
        effects: [
          'They lose admin access straight away.',
          '**Their admin password, two-step set-up and recovery codes are deleted**, and every Ona Admin session ends. If they’re made an admin again, they get a new temporary password.',
          'Their Ona account, app sign-in and weddings are untouched.',
        ],
      };

    case 'reset-password':
      return {
        title: `Reset ${name}’s admin password?`, operation: 'user.admin_password_reset', confirmLabel: 'Reset password', danger: true,
        effects: [
          'Their current password stops working, and every Ona Admin session they have ends now.',
          'Ona makes a new temporary password. You’ll see it once; they replace it at first sign-in.',
          'Use this when they’ve forgotten it or think someone else knows it.',
        ],
      };

    case 'reset-two-step':
      return {
        title: `Reset ${name}’s two-step sign-in?`, sub: 'For a lost or replaced phone.', operation: 'user.admin_2fa_reset',
        confirmLabel: 'Reset two-step', danger: true,
        effects: [
          'Their authenticator set-up and recovery codes stop working, and every Ona Admin session they have ends now.',
          'At their next sign-in they enter their password, then set up an authenticator app again and get new recovery codes.',
          '**Check it’s really them first** (a call or in person). Someone who stole their password would ask for exactly this.',
        ],
      };

    case 'sign-out':
      return {
        title: `Sign ${name} out everywhere?`, operation: 'user.signed_out', confirmLabel: 'Sign out everywhere',
        effects: [
          `Ends every session (${devices} device${devices === 1 ? '' : 's'}).`,
          'They can sign straight back in. For a lost phone this is enough; to keep someone out, suspend instead.',
        ],
      };

    case 'suspend':
      return {
        title: `Suspend ${name}?`, operation: 'user.suspended', confirmLabel: 'Suspend account', danger: true,
        effects: [
          'Signs out every device straight away and refuses sign-in.',
          'Their weddings keep working: guests can still open invitations and co-hosts keep editing. **Suspend a wedding separately** if it’s the problem.',
          'They see a fixed message, never your reason.',
        ],
      };

    case 'unsuspend':
      return {
        title: `Lift ${name}’s suspension?`, operation: 'user.unsuspended', confirmLabel: 'Lift suspension',
        effects: ['They can sign in again.', 'Old sessions stay signed out.'],
      };

    case 'delete':
      return {
        title: `Delete ${name}’s account?`, sub: 'The same as the user deleting it themselves.', operation: 'user.deleted',
        confirmLabel: 'Delete account', danger: true,
        effects: [
          'Signs them out everywhere.',
          ...(extra.preview ?? []).map(weddingEffect),
          'Name, email, phone and sign-in methods are purged after 30 days.',
          user.status === 'suspended'
            ? 'They’re suspended, so they can’t sign in to restore it.'
            : 'Within 30 days they can sign in and choose **Restore my account**; signing in alone doesn’t restore it. To keep them out for good, suspend the account as well.',
        ],
      };

    case 'revoke': {
      const device = extra.session?.deviceName ?? 'this device';
      return {
        title: `Sign out ${device}?`, operation: 'user.session_revoked', confirmLabel: 'Sign out device', effects: [],
        note: `${name} is signed out of ${device} only. They can sign back in on it.`,
      };
    }
  }
}

/** One wedding's line in the delete confirmation, from the deletion preview. */
function weddingEffect(wedding: DeletionPreviewWeddingEntity): string {
  const names = `${wedding.nameA} & ${wedding.nameB}`;
  if (wedding.outcome === 'transfers') return `**${names}** moves to **${wedding.successorName}**, the co-host who joined first.`;
  if (wedding.outcome === 'offline') return `**${names}** goes offline (no co-host to take over).`;
  return `They leave **${names}** (${(ROLE_LABELS[wedding.role] ?? wedding.role).toLowerCase()}); it carries on without them.`;
}
