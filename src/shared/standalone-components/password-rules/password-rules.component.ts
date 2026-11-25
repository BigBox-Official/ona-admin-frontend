import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PasswordRule } from '../../../utils/password-rules';

/** The live checklist under a new-password box. */
@Component({
  selector: 'ona-password-rules',
  templateUrl: './password-rules.component.html',
  styleUrl: './password-rules.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordRulesComponent {
  readonly rules = input.required<PasswordRule[]>();
}
