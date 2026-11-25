import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { AdminWeddingMemberEntity } from '../../../../sdk/ona-api';
import { formatPhone, initialsOf, ROLE_LABELS } from '../../../../utils/format';
import { relativeTime, shortDate } from '../../../../utils/relative-time';

/** The Hosts and helpers tab: who runs the wedding, removed ones included. Helper invite links are credentials, so they're never shown. */
@Component({
  selector: 'ona-wedding-people',
  standalone: false,
  templateUrl: './wedding-people.component.html',
  styleUrl: './wedding-people.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeddingPeopleComponent {
  private readonly router = inject(Router);

  readonly members = input.required<AdminWeddingMemberEntity[]>();

  protected readonly role = (role: string) => ROLE_LABELS[role] ?? role;
  protected readonly phone = formatPhone;
  protected readonly initials = initialsOf;
  protected readonly date = shortDate;
  protected readonly ago = (iso: string) => relativeTime(iso);

  protected open(member: AdminWeddingMemberEntity) {
    if (member.userId) this.router.navigate(['/accounts', member.userId]);
  }
}
