import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AuditLogEntity } from '../../../../sdk/ona-api';
import { auditSentence, auditTitle } from '../../../../utils/audit';
import { shortDateTime } from '../../../../utils/relative-time';

/** Keys whose values are never shown, whatever the API sends: a credential has no place on screen (invariant 1). */
const SECRET_KEY = /password|secret|token|otpauth/i;

/** The details of one audit entry: when, who, what, a sentence, and the raw `meta`, with anything credential-like hidden. */
@Component({
  selector: 'ona-audit-drawer',
  standalone: false,
  templateUrl: './audit-drawer.component.html',
  styleUrl: './audit-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditDrawerComponent {
  readonly entry = input<AuditLogEntity | null>(null);
  readonly closed = output<void>();

  protected readonly title = computed(() => { const e = this.entry(); return e ? auditTitle(e) : ''; });
  protected readonly sentence = computed(() => { const e = this.entry(); return e ? auditSentence(e) : ''; });
  protected readonly when = computed(() => { const e = this.entry(); return e ? `${shortDateTime(e.at)} UTC` : ''; });
  protected readonly raw = computed(() => {
    const meta = this.entry()?.meta ?? {};
    return JSON.stringify(meta, (key, value) => SECRET_KEY.test(key) && typeof value !== 'boolean' ? '[hidden]' : value, 2);
  });

  protected onVisible(open: boolean) {
    if (!open) this.closed.emit();
  }
}
