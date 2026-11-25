import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminPaymentCurrenciesEntity, AdminPaymentCurrencyEntity, AdminService, CheckoutProvider } from '../../../../../sdk/ona-api';
import { ToastrService } from '../../../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../../../utils/api';
import { PROVIDER_PAYMENT_LABELS } from '../../../../../utils/format';
import { ApiError } from '../../../../../utils/types/models/api.model';

export interface ProviderOption { provider: CheckoutProvider; on: boolean; currencies: string[]; }

/**
 * Choose who takes new checkouts in one currency. Every provider is listed; one that is off, or can't charge the
 * currency, is disabled and says why (the API refuses it too). Saving gives the page the list the API sends back.
 */
@Component({
  selector: 'ona-provider-dialog',
  standalone: false,
  templateUrl: './provider-dialog.component.html',
  styleUrl: './provider-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderDialogComponent {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  readonly visible = model(false);
  readonly row = input.required<AdminPaymentCurrencyEntity>();
  readonly providers = input.required<ProviderOption[]>();
  readonly saved = output<AdminPaymentCurrenciesEntity>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    provider: new FormControl<CheckoutProvider | null>(null),
  });

  protected readonly label = (provider: string | null) => (provider ? PROVIDER_PAYMENT_LABELS[provider] ?? provider : 'Nobody');
  protected readonly now = computed(() => {
    const { provider, source, chosen } = this.row();
    if (!provider) return chosen ? `nobody (you chose ${this.label(chosen)}, which is switched off)` : 'nobody can take it';
    return `${this.label(provider)} (${source === 'admin' ? 'your choice' : 'the default'})`;
  });

  /** Where "Save choice" is allowed: a provider that can take it, and not the one already in charge by choice. */
  protected readonly selected = signal<CheckoutProvider | null>(null);
  protected readonly canSave = computed(() => {
    const picked = this.selected();
    const { provider, source } = this.row();
    return !!picked && !(picked === provider && source === 'admin');
  });
  protected readonly effects = computed(() => {
    const picked = this.selected();
    return [
      picked ? `New checkouts in ${this.row().currency} go to **${this.label(picked)}**.` : `Choose who takes new checkouts in ${this.row().currency}.`,
      'Payments already started finish with the provider they began with.',
    ];
  });

  constructor() {
    this.form.controls.provider.valueChanges.subscribe((value) => this.selected.set(value));
    effect(() => {
      if (!this.visible()) return;
      untracked(() => {
        const { provider } = this.row();
        this.error.set('');
        this.form.reset({ provider: this.providers().some((p) => p.provider === provider && this.can(p)) ? provider : null });
        this.selected.set(this.form.controls.provider.value);
      });
    });
  }

  protected can(option: ProviderOption): boolean {
    return option.on && option.currencies.includes(this.row().currency);
  }

  protected submit() {
    const provider = this.selected();
    if (this.busy() || !this.canSave() || !provider) return;
    const currency = this.row().currency;
    this.error.set('');
    this.busy.set(true);
    this.adminApi.adminPaymentsControllerSetCurrencyV1({ body: { currency, provider } }).pipe(unwrap<AdminPaymentCurrenciesEntity>(), finalize(() => this.busy.set(false))).subscribe({
      next: (data) => {
        this.visible.set(false);
        this.toastr.showSuccess(`${currency}: new checkouts go to ${this.label(provider)}.`);
        this.saved.emit(data);
      },
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }
}
