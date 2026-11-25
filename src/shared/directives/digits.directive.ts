import { Directive, ElementRef, inject, output } from '@angular/core';
import { NgControl } from '@angular/forms';

/**
 * A 6-digit authenticator code box: digits only, no more than six, and `completed` fires on the sixth digit so the
 * form can submit itself. Put it on an input with a form control.
 */
@Directive({
  selector: 'input[onaDigits]',
  host: {
    inputmode: 'numeric',
    autocomplete: 'one-time-code',
    maxlength: '6',
    '(input)': 'clean()',
  },
})
export class DigitsDirective {
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly control = inject(NgControl, { self: true, optional: true });

  /** The six digits, once they're all in. */
  readonly completed = output<string>();

  protected clean() {
    const digits = this.element.value.replace(/\D/g, '').slice(0, 6);
    if (digits !== this.element.value) {
      this.element.value = digits;
      this.control?.control?.setValue(digits);
    }
    if (digits.length === 6) this.completed.emit(digits);
  }
}
