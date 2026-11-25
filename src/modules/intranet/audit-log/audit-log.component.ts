import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder: the screen itself is built in a later milestone (docs/BUILD-PLAN.md). */
@Component({
  selector: 'ona-audit-log',
  standalone: false,
  templateUrl: './audit-log.component.html',
  styleUrl: './audit-log.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditLogComponent {}
