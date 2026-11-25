import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AdminInvitationEntity, AdminWeddingDetailEntity } from '../../../../sdk/ona-api';
import { UtilityService } from '../../../../shared/services/utility/utility.service';
import { eventName, formatPhone, RETENTION_LABELS } from '../../../../utils/format';
import { dayDate, relativeTime, shortDate } from '../../../../utils/relative-time';
import { GuestSummary } from '../../../../utils/types/models/wedding.model';

/** The Overview tab: events with their reply bars and open links, what the purge kept, settings and counts. */
@Component({
  selector: 'ona-wedding-overview',
  standalone: false,
  templateUrl: './wedding-overview.component.html',
  styleUrl: './wedding-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeddingOverviewComponent {
  private readonly utility = inject(UtilityService);

  readonly wedding = input.required<AdminWeddingDetailEntity>();

  /** Set once the retention purge has deleted the guests. */
  protected readonly summary = computed(() => this.wedding().guestSummary as GuestSummary | null);
  protected readonly guestsDeleted = computed(() => !!this.summary());

  protected readonly eventName = eventName;
  protected readonly day = dayDate;
  protected readonly date = shortDate;
  protected readonly ago = (iso: string | null) => relativeTime(iso);
  protected readonly phone = formatPhone;
  protected readonly retention = (value: string) => RETENTION_LABELS[value] ?? value;

  protected eventState(invitation: AdminInvitationEntity): { tone: string; label: string } {
    if (invitation.ended) return { tone: 'grey', label: 'Ended' };
    return invitation.state === 'live' ? { tone: 'ok', label: 'Live' } : { tone: 'grey', label: 'Draft' };
  }

  /** Reply shares for the bar: parties coming, can't come, and still awaiting, as percentages of those invited. */
  protected shares(invitation: AdminInvitationEntity) {
    const { invited, attending, declined, awaiting } = invitation.replies;
    const total = Math.max(1, invited);
    return { attending: (attending / total) * 100, declined: (declined / total) * 100, awaiting: (awaiting / total) * 100 };
  }

  /** "2027-12" or "2027-12-12" as a date; the purge happens in that month. */
  protected purgeOn(purgeAt: string) {
    return dayDate(purgeAt).replace(/^\w+, /, '');
  }

  protected copyLink(url: string) {
    this.utility.copyToClipboard(url, 'Open link copied');
  }
}
