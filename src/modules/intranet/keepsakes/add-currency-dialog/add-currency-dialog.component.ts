import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { concat, finalize, ignoreElements, Observable } from 'rxjs';
import { AdminService } from '../../../../sdk/ona-api';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { toMinorUnits } from '../../../../utils/format';
import { ApiError } from '../../../../utils/types/models/api.model';

/** Currencies an admin can add (USD is always there as the fallback). */
const AVAILABLE = ['GBP', 'EUR', 'CAD', 'GHS', 'KES', 'ZAR'];
const DESIGNS = [{ key: 'classic', label: 'Classic' }, { key: 'heirloom', label: 'Heirloom' }, { key: 'signature', label: 'Signature' }] as const;

/** Add a currency: pick it, then price whichever designs are for sale there. Weddings set to it pay in it instead of USD. */
@Component({
  selector: 'ona-add-currency-dialog',
  standalone: false,
  templateUrl: './add-currency-dialog.component.html',
  styleUrl: './add-currency-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddCurrencyDialogComponent {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  readonly visible = model(false);
  /** Currencies that already have prices. */
  readonly existing = input<string[]>([]);
  readonly saved = output<void>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly designs = DESIGNS;
  protected readonly options = computed(() => AVAILABLE.filter((c) => !this.existing().includes(c)));

  protected readonly form = new FormGroup({
    currency: new FormControl('', { nonNullable: true }),
    classic: new FormControl('', { nonNullable: true }),
    heirloom: new FormControl('', { nonNullable: true }),
    signature: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      untracked(() => { this.error.set(''); this.form.reset({ currency: this.options()[0] ?? '', classic: '', heirloom: '', signature: '' }); });
    });
  }

  protected submit() {
    if (this.busy()) return;
    const value = this.form.getRawValue();
    const currency = value.currency;
    const calls: Observable<unknown>[] = [];

    for (const design of DESIGNS) {
      const text = value[design.key].trim();
      if (!text) continue;
      const amount = toMinorUnits(text, currency);
      if (!(amount >= 0)) { this.error.set(`Check the ${design.label} price.`); return; }
      calls.push(this.adminApi.adminKeepsakesControllerSetPriceV1({ body: { design: design.key, currency, amount } }));
    }
    if (!currency) { this.error.set('Choose a currency.'); return; }
    if (!calls.length) { this.error.set('Add at least one price.'); return; }

    this.error.set('');
    this.busy.set(true);
    // One at a time, so the limit of requests a minute is never an issue.
    concat(...calls).pipe(ignoreElements(), finalize(() => this.busy.set(false))).subscribe({
      complete: () => { this.visible.set(false); this.toastr.showSuccess(`${currency} added`); this.saved.emit(); },
      error: (failure: unknown) => { this.error.set(ApiError.from(failure).message); this.saved.emit(); },
    });
  }
}
