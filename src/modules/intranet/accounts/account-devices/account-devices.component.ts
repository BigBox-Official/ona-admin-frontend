import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AdminSessionEntity } from '../../../../sdk/ona-api';
import { PLATFORM_LABELS } from '../../../../utils/format';
import { relativeTime, shortDate } from '../../../../utils/relative-time';

/** The Devices tab: signed-in sessions, each with Sign out (unless the account can't be changed). */
@Component({
  selector: 'ona-account-devices',
  standalone: false,
  templateUrl: './account-devices.component.html',
  styleUrl: './account-devices.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDevicesComponent {
  readonly sessions = input.required<AdminSessionEntity[]>();
  /** False for your own account and purged ones. */
  readonly canChange = input(true);
  readonly revoke = output<AdminSessionEntity>();

  protected readonly platform = (platform: string) => PLATFORM_LABELS[platform] ?? platform;
  protected readonly ago = (iso: string) => relativeTime(iso);
  protected readonly date = shortDate;
  protected readonly method = (method: string | null) => method === 'admin_password' ? 'Ona Admin' : null;
}
