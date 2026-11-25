import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Router } from '@angular/router';
import { inject } from '@angular/core';
import { AdminMembershipEntity } from '../../../../sdk/ona-api';
import { ROLE_LABELS, WEDDING_STATUS } from '../../../../utils/format';
import { shortDate } from '../../../../utils/relative-time';

/** The Weddings tab: every wedding they were invited to, removed ones included, each linking to the wedding. */
@Component({
  selector: 'ona-account-weddings',
  standalone: false,
  templateUrl: './account-weddings.component.html',
  styleUrl: './account-weddings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountWeddingsComponent {
  private readonly router = inject(Router);

  readonly memberships = input.required<AdminMembershipEntity[]>();

  protected readonly role = (role: string) => ROLE_LABELS[role] ?? role;
  protected readonly statusOf = (status: string) => WEDDING_STATUS[status];
  protected readonly date = shortDate;
  protected readonly monogram = (m: AdminMembershipEntity) => `${m.nameA[0] ?? ''}&${m.nameB[0] ?? ''}`;

  protected open(weddingId: string) {
    this.router.navigate(['/weddings', weddingId]);
  }
}
