import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

/** A password box with Show / Hide. Rules or hints go inside it (projected), under the box. */
@Component({
  selector: 'ona-password-field',
  imports: [ReactiveFormsModule],
  templateUrl: './password-field.component.html',
  styleUrl: './password-field.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordFieldComponent {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  /** `current-password` or `new-password`, so password managers do the right thing. */
  readonly autocomplete = input('current-password');
  readonly big = input(false);

  protected readonly shown = signal(false);

  protected toggle(box: HTMLInputElement) {
    this.shown.update((on) => !on);
    box.focus();
  }
}
