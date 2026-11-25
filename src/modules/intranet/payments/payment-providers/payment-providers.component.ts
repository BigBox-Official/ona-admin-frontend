import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AdminPaymentCurrenciesEntity, AdminPaymentCurrencyEntity, AdminService, CheckoutProvider } from '../../../../sdk/ona-api';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../../utils/api';
import { PROVIDER_PAYMENT_LABELS } from '../../../../utils/format';
import { ApiError } from '../../../../utils/types/models/api.model';

/** Every provider the API can route to, in the order the API tries them by default. */
const ALL_PROVIDERS = [CheckoutProvider.PAYSTACK, CheckoutProvider.FLUTTERWAVE, CheckoutProvider.STRIPE];

/**
 * Payments, Providers tab: which provider takes new checkouts in each currency. A provider is "on" when its keys are set on the API's
 * server (the portal can't change that). With no choice a currency goes to the first provider that is on and can charge
 * it. A change only affects new checkouts: a payment already started finishes with the provider it began with.
 * Loaded once; saving a choice shows the list the API sends back, removing one reads it again.
 */
@Component({
  selector: 'ona-payment-providers',
  standalone: false,
  templateUrl: './payment-providers.component.html',
  styleUrl: './payment-providers.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentProvidersComponent implements OnInit {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  protected readonly data = signal<AdminPaymentCurrenciesEntity | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly label = (provider: string | null) => (provider ? PROVIDER_PAYMENT_LABELS[provider] ?? provider : 'Nobody');
  protected readonly joined = (currencies: string[]) => currencies.join(', ');

  /** All three providers, each with whether it's on and what it can charge. */
  protected readonly providers = computed(() => {
    const on = this.data()?.providers ?? [];
    return ALL_PROVIDERS.map((provider) => {
      const found = on.find((p) => p.provider === provider);
      return { provider, on: !!found, currencies: found?.currencies ?? [] };
    });
  });
  protected readonly noneOn = computed(() => !this.loading() && !this.error() && !(this.data()?.providers.length));

  /** NGN and USD first, then A to Z. */
  protected readonly rows = computed(() => {
    const rank = (c: string) => (c === 'NGN' ? 0 : c === 'USD' ? 1 : 2);
    return [...(this.data()?.currencies ?? [])].sort((a, b) => rank(a.currency) - rank(b.currency) || a.currency.localeCompare(b.currency));
  });

  // Changing one currency: the dialog
  protected readonly changeOpen = signal(false);
  protected readonly changing = signal<AdminPaymentCurrencyEntity | null>(null);

  // Going back to the default
  protected readonly resetOpen = signal(false);
  protected readonly resetting = signal('');
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');

  logos = {
    'flutterwave': '/assets/img/PSPs/flutterwave.svg',
    'paystack': '/assets/img/PSPs/paystack.svg',
    'stripe': '/assets/img/PSPs/stripe.png',
  }

  ngOnInit() {
    this.load();
  }

  protected load() {
    this.error.set('');
    this.adminApi.adminPaymentsControllerCurrenciesV1().pipe(unwrap<AdminPaymentCurrenciesEntity>(), finalize(() => this.loading.set(false))).subscribe({
      next: (data) => this.data.set(data),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  /** The providers that are on and can charge this currency: the ones an admin may choose. */
  protected canTake(currency: string): string[] {
    return (this.data()?.providers ?? []).filter((p) => p.currencies.includes(currency)).map((p) => p.provider);
  }

  /** Who a currency would go to with no choice: the first provider that is on and can charge it. */
  protected defaultFor(currency: string): string | null {
    return this.canTake(currency)[0] ?? null;
  }

  protected whyNoChange(currency: string): string {
    return this.noneOn() ? 'No provider is switched on' : `No provider that’s switched on can charge ${currency}`;
  }

  protected change(row: AdminPaymentCurrencyEntity) {
    this.changing.set(row);
    this.changeOpen.set(true);
  }

  protected saved(data: AdminPaymentCurrenciesEntity) {
    this.data.set(data);
  }

  protected askReset(currency: string) {
    this.resetting.set(currency);
    this.actionError.set('');
    this.resetOpen.set(true);
  }

  protected confirmReset() {
    const currency = this.resetting();
    this.busy.set(true);
    this.actionError.set('');
    this.adminApi.adminPaymentsControllerRemoveCurrencyV1({ currency }).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => { this.resetOpen.set(false); this.toastr.showSuccess(`${currency} is back to the default provider.`); this.load(); },
      error: (failure: unknown) => this.actionError.set(ApiError.from(failure).message),
    });
  }
}
