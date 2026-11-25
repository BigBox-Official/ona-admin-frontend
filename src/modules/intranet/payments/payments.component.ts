import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Payments: **Providers** (which provider takes new checkouts in each currency) and **Transactions** (every payment that
 * went through a provider or a store, searchable, with the refunds on each). The tab and the transaction filters live in
 * the address, so reload and the back button work; the components under it get what they need from here.
 */
@Component({
  selector: 'ona-payments',
  standalone: false,
  templateUrl: './payments.component.html',
  styleUrl: './payments.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentsComponent {
  private readonly router = inject(Router);

  readonly tab = input<string>();
  readonly search = input<string>();
  readonly status = input<string>();
  readonly provider = input<string>();
  readonly currency = input<string>();
  readonly refunded = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();

  protected readonly current = computed<'providers' | 'transactions'>(() => (this.tab() === 'transactions' ? 'transactions' : 'providers'));

  protected go(tab: 'providers' | 'transactions') {
    // Each tab starts clean: its own filters and page.
    this.router.navigate([], {
      queryParams: { tab: tab === 'providers' ? null : tab, search: null, status: null, provider: null, currency: null, refunded: null, from: null, to: null, page: null, size: null },
      replaceUrl: true,
    });
  }
}
