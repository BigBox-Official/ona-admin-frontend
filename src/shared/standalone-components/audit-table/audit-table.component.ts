import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuditLogEntity } from '../../../sdk/ona-api';
import { auditSentence, auditTitle } from '../../../utils/audit';
import { relativeTime, shortDateTime } from '../../../utils/relative-time';

/** Audit entries as a table: when, what, who, the wedding or account, and a sentence for `meta`. Used by every History tab and the Audit log. */
@Component({
  selector: 'ona-audit-table',
  imports: [RouterLink],
  templateUrl: './audit-table.component.html',
  styleUrl: './audit-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditTableComponent {
  readonly rows = input.required<AuditLogEntity[]>();
  /** Rows open a drawer with the details (Audit log screen). */
  readonly clickable = input(false);
  readonly open = output<AuditLogEntity>();

  protected readonly title = auditTitle;
  protected readonly sentence = auditSentence;
  protected readonly relative = (iso: string) => relativeTime(iso);
  protected readonly dateTime = shortDateTime;

  protected accountId(entry: AuditLogEntity): string | null {
    const id = entry.meta?.['userId'];
    return typeof id === 'string' ? id : null;
  }
}
