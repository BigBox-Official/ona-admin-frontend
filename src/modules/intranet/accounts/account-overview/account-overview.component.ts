import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AdminUserDetailEntity } from '../../../../sdk/ona-api';
import { accountName, formatPhone, PROVIDER_LABELS } from '../../../../utils/format';
import { relativeTime, shortDate, timeUntil } from '../../../../utils/relative-time';

/** The Overview tab: details, the admin password and two-step state, the suspension reason, and sign-in methods. */
@Component({
  selector: 'ona-account-overview',
  standalone: false,
  templateUrl: './account-overview.component.html',
  styleUrl: './account-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountOverviewComponent {
  readonly user = input.required<AdminUserDetailEntity>();

  protected readonly isAdmin = computed(() => this.user().role === 'ADMIN');
  protected readonly name = computed(() => accountName(this.user()));
  protected readonly purgeOn = computed(() => {
    const deleted = this.user().deletedAt;
    return deleted ? shortDate(new Date(new Date(deleted).getTime() + 30 * 864e5).toISOString()) : '';
  });

  protected readonly phone = formatPhone;
  protected readonly ago = (iso: string | null) => relativeTime(iso);
  protected readonly until = (iso: string | null) => timeUntil(iso);
  protected readonly date = shortDate;
  protected readonly providerLabel = (provider: string) => PROVIDER_LABELS[provider] ?? provider;
}
