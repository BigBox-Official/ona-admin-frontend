import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { finalize, Observable } from 'rxjs';
import { AdminKeepsakePriceEntity, AdminService } from '../../../../sdk/ona-api';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { DESIGN_LABELS, formatMoney, minorPerMajor, toMinorUnits } from '../../../../utils/format';
import { relativeTime } from '../../../../utils/relative-time';
import { ApiError } from '../../../../utils/types/models/api.model';

type Mode = 'charge' | 'free' | 'off';

/** "₦6,000" for 600000 kobo: the symbol shown beside the money field. */
const SYMBOLS: Record<string, string> = { NGN: '₦', USD: '$', GBP: '£', EUR: '€', CAD: 'CA$', GHS: 'GH₵', KES: 'KSh', ZAR: 'R' };

/**
 * One design in one currency: charge an amount, make it free, or stop selling it. Amounts are typed in whole units and
 * saved in minor units. Classic can't be "not for sale": unpriced, it's free.
 */
@Component({
  selector: 'ona-price-dialog',
  standalone: false,
  templateUrl: './price-dialog.component.html',
  styleUrl: './price-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriceDialogComponent {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  readonly visible = model(false);
  readonly design = input.required<string>();
  readonly currency = input.required<string>();
  /** What it costs now; undefined when it isn't priced. */
  readonly price = input<AdminKeepsakePriceEntity | undefined>();
  readonly saved = output<void>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    mode: new FormControl<Mode>('charge', { nonNullable: true }),
    amount: new FormControl('', { nonNullable: true }),
  });

  protected readonly label = computed(() => DESIGN_LABELS[this.design()] ?? this.design());
  protected readonly isClassic = computed(() => this.design() === 'classic');
  protected readonly symbol = computed(() => SYMBOLS[this.currency()] ?? this.currency());
  protected readonly now = computed(() => {
    const p = this.price();
    if (!p) return this.isClassic() ? 'Free (not priced)' : 'Not for sale';
    return `${p.amount === 0 ? 'Free' : formatMoney(p.amount, this.currency())} · changed ${relativeTime(p.updatedAt)}`;
  });

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      untracked(() => {
        const p = this.price();
        const mode: Mode = !p ? (this.isClassic() ? 'free' : 'off') : p.amount === 0 ? 'free' : 'charge';
        this.error.set('');
        this.form.reset({ mode, amount: p && p.amount ? String(p.amount / minorPerMajor(this.currency())) : '' });
      });
    });
  }

  /** Typing an amount means "Charge". */
  protected chargeFocus() {
    this.form.controls.mode.setValue('charge');
  }

  protected submit() {
    if (this.busy()) return;
    const { mode, amount } = this.form.getRawValue();
    const design = this.design();
    const currency = this.currency();
    const minor = toMinorUnits(amount, currency);

    if (mode === 'charge' && !(minor > 0)) { this.error.set('Enter a price above zero, or choose Free.'); return; }

    const request: Observable<unknown> = mode === 'off'
      ? this.adminApi.adminKeepsakesControllerRemovePriceV1({ design: design as 'classic' | 'heirloom' | 'signature', currency })
      : this.adminApi.adminKeepsakesControllerSetPriceV1({ body: { design: design as 'classic' | 'heirloom' | 'signature', currency, amount: mode === 'free' ? 0 : minor } });

    this.error.set('');
    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.visible.set(false);
        const result = mode === 'off' ? 'Not for sale' : mode === 'free' ? 'Free' : formatMoney(minor, currency);
        this.toastr.showSuccess(`${this.label()} in ${currency}: ${result}`);
        this.saved.emit();
      },
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }
}
