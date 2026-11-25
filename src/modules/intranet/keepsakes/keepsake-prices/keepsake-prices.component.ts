import { ChangeDetectionStrategy, Component, computed, inject, model, OnInit, signal } from '@angular/core';
import { concat, finalize, ignoreElements } from 'rxjs';
import { AdminKeepsakePriceEntity, AdminService } from '../../../../sdk/ona-api';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../../utils/api';
import { DESIGN_LABELS, formatMoney } from '../../../../utils/format';
import { relativeTime } from '../../../../utils/relative-time';
import { ApiError } from '../../../../utils/types/models/api.model';

const DESIGNS = ['classic', 'heirloom', 'signature'] as const;

/**
 * Prices: one row per currency, one column per design. Each cell opens its price (charge, free or not for sale); a
 * currency can be added or removed. A wedding pays in its own currency, or USD when that currency has no prices, and
 * changing a price only affects new purchases. Loaded once; every change reads it again.
 */
@Component({
  selector: 'ona-keepsake-prices',
  standalone: false,
  templateUrl: './keepsake-prices.component.html',
  styleUrl: './keepsake-prices.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KeepsakePricesComponent implements OnInit {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  /** "Add a currency" is a button in the page header, so the page owns whether it's open. */
  readonly adding = model(false);

  protected readonly prices = signal<AdminKeepsakePriceEntity[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly designs = DESIGNS;
  protected readonly designLabel = (design: string) => DESIGN_LABELS[design] ?? design;

  /** NGN and USD first, then the rest A to Z. */
  protected readonly currencies = computed(() => {
    const rank = (c: string) => c === 'NGN' ? 0 : c === 'USD' ? 1 : 2;
    return [...new Set(this.prices().map((p) => p.currency))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  });

  // One price: the dialog
  protected readonly priceOpen = signal(false);
  protected readonly editing = signal<{ design: string; currency: string } | null>(null);
  protected readonly editingPrice = computed(() => {
    const e = this.editing();
    return e ? this.priceOf(e.design, e.currency) : undefined;
  });

  // Removing a currency
  protected readonly removeOpen = signal(false);
  protected readonly removing = signal('');
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');

  ngOnInit() {
    this.load();
  }

  protected load() {
    this.error.set('');
    this.adminApi.adminKeepsakesControllerPricesV1().pipe(unwrap<AdminKeepsakePriceEntity[]>(), finalize(() => this.loading.set(false))).subscribe({
      next: (prices) => this.prices.set(prices),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  protected priceOf(design: string, currency: string) {
    return this.prices().find((p) => p.design === design && p.currency === currency);
  }

  /** What a cell says: the price, Free, or that it isn't sold (Classic unpriced is free). */
  protected label(design: string, currency: string): string {
    const p = this.priceOf(design, currency);
    if (!p) return design === 'classic' ? 'Free (not priced)' : 'Not for sale';
    return p.amount === 0 ? 'Free' : formatMoney(p.amount, currency);
  }

  protected lastChanged(currency: string): string {
    const latest = this.prices().filter((p) => p.currency === currency).map((p) => p.updatedAt).sort().at(-1);
    return relativeTime(latest);
  }

  protected edit(design: string, currency: string) {
    this.editing.set({ design, currency });
    this.priceOpen.set(true);
  }

  protected askRemove(currency: string) {
    this.removing.set(currency);
    this.actionError.set('');
    this.removeOpen.set(true);
  }

  protected confirmRemove() {
    const currency = this.removing();
    const rows = this.prices().filter((p) => p.currency === currency);
    this.busy.set(true);
    this.actionError.set('');
    // One at a time: a request for each design that has a price in it.
    concat(...rows.map((p) => this.adminApi.adminKeepsakesControllerRemovePriceV1({ design: p.design, currency }))).pipe(ignoreElements(), finalize(() => this.busy.set(false))).subscribe({
      complete: () => { this.removeOpen.set(false); this.toastr.showSuccess(`${currency} removed. Those weddings pay in USD.`); this.load(); },
      error: (failure: unknown) => { this.actionError.set(ApiError.from(failure).message); this.load(); },
    });
  }
}
