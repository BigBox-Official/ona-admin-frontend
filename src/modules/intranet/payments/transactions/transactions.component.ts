import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, EMPTY, switchMap, tap } from 'rxjs';
import { AdminService, AdminTransactionEntity, PaginationMeta, PurchaseProvider, PurchaseStatus } from '../../../../sdk/ona-api';
import { unwrapPage } from '../../../../utils/api';
import { Constant } from '../../../../utils/constants/contants';
import { DESIGN_LABELS, formatMoney, PROVIDER_PAYMENT_LABELS } from '../../../../utils/format';
import { shortDateTime } from '../../../../utils/relative-time';
import { ApiError } from '../../../../utils/types/models/api.model';

const STATUSES = Object.values(PurchaseStatus) as PurchaseStatus[];
/** Where money comes from: a gift (`admin`) is never a transaction, so it isn't offered. */
const PROVIDERS = (Object.values(PurchaseProvider) as PurchaseProvider[]).filter((p) => p !== PurchaseProvider.ADMIN);
const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'GHS', 'KES', 'ZAR', 'CAD'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Midnight UTC at the start of a `YYYY-MM-DD` day. */
const startOf = (day: string) => `${day}T00:00:00.000Z`;
/** Midnight UTC after a `YYYY-MM-DD` day: the API's `to` is exclusive, the screen's is the last day included. */
const endOf = (day: string) => new Date(Date.parse(startOf(day)) + 86_400_000).toISOString();

/**
 * Transactions: search (our reference, the provider's id, or a buyer's id), status, provider, currency, refunded and a
 * date range, newest first with numbered pages. A row opens a panel with the refunds; the wedding it paid for is a link.
 * Filters live in the address. Reading this isn't audit-logged (no personal details).
 */
@Component({
  selector: 'ona-transactions',
  standalone: false,
  templateUrl: './transactions.component.html',
  styleUrl: './transactions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransactionsComponent {
  private readonly adminApi = inject(AdminService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly search = input<string>();
  readonly status = input<string>();
  readonly provider = input<string>();
  readonly currency = input<string>();
  readonly refunded = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();

  protected readonly pageNo = computed(() => Math.max(1, Math.floor(Number(this.page())) || 1));
  protected readonly limit = computed(() => (Constant.PAGE_SIZES.includes(Number(this.size())) ? Number(this.size()) : Constant.PAGE_SIZE));
  private readonly term = computed(() => (this.search() ?? '').trim());
  protected readonly statusFilter = computed(() => STATUSES.find((s) => s === this.status()));
  protected readonly providerFilter = computed(() => PROVIDERS.find((p) => p === this.provider()));
  protected readonly currencyFilter = computed(() => (/^[A-Z]{3}$/.test(this.currency() ?? '') ? this.currency() : undefined));
  protected readonly refundedOnly = computed(() => this.refunded() === 'true');
  protected readonly fromDay = computed(() => (DAY.test(this.from() ?? '') ? this.from()! : ''));
  protected readonly toDay = computed(() => (DAY.test(this.to() ?? '') ? this.to()! : ''));
  protected readonly filtered = computed(() => !!(this.term() || this.statusFilter() || this.providerFilter() || this.currencyFilter() || this.refundedOnly() || this.fromDay() || this.toDay()));

  protected readonly statuses = STATUSES;
  protected readonly providers = PROVIDERS;
  protected readonly currencies = CURRENCIES;
  protected readonly searchBox = new FormControl('', { nonNullable: true });

  protected readonly rows = signal<AdminTransactionEntity[]>([]);
  protected readonly pagination = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly selected = signal<string | null>(null);
  /** Bumped to read the list again (a refund was asked for from the panel). */
  private readonly reload = signal(0);

  protected readonly providerLabel = (provider: string) => PROVIDER_PAYMENT_LABELS[provider] ?? provider;
  protected readonly designLabel = (design: string) => DESIGN_LABELS[design] ?? design;
  protected readonly money = formatMoney;
  protected readonly dateTime = shortDateTime;

  constructor() {
    toObservable(computed(() => ({
      search: this.term() || undefined, status: this.statusFilter(), provider: this.providerFilter(), currency: this.currencyFilter(),
      refunded: this.refundedOnly() || undefined,
      from: this.fromDay() ? startOf(this.fromDay()) : undefined, to: this.toDay() ? endOf(this.toDay()) : undefined,
      page: this.pageNo(), limit: this.limit(), reload: this.reload(),
    }))).pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap(({ reload: _, ...query }) => this.adminApi.adminTransactionsControllerListV1(query).pipe(
        unwrapPage<AdminTransactionEntity>(),
        catchError((failure: unknown) => {
          this.error.set(ApiError.from(failure).message);
          this.rows.set([]);
          this.loading.set(false);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((page) => { this.rows.set(page.items); this.pagination.set(page.pagination); this.loading.set(false); });

    // The box waits a moment before it asks, and follows the address (back button, Clear filters).
    this.searchBox.valueChanges.pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.setFilter({ search: value.trim() || null }));
    effect(() => {
      const term = this.search() ?? '';
      untracked(() => { if (this.searchBox.value.trim() !== term.trim()) this.searchBox.setValue(term, { emitEvent: false }); });
    });
  }

  protected setFilter(change: Record<string, string | null>) {
    this.router.navigate([], { queryParams: { ...change, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected setPage(page: number) {
    this.router.navigate([], { queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
  }

  protected setSize(size: number) {
    this.router.navigate([], { queryParams: { size: size === Constant.PAGE_SIZE ? null : size, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected clear() {
    this.router.navigate([], {
      queryParams: { search: null, status: null, provider: null, currency: null, refunded: null, from: null, to: null, page: null },
      queryParamsHandling: 'merge', replaceUrl: true,
    });
  }

  /** A refund was asked for from the panel: read the list again so the row says so. */
  protected refreshed() {
    this.reload.update((n) => n + 1);
  }

  /** What a row says about its status: Paid, Part-refunded, Refund requested (waiting for the provider), Refunded or Pending. */
  protected state(t: AdminTransactionEntity): { tone: string; label: string } {
    if (t.status === 'paid' && t.refundPendingAmount > 0) return { tone: 'warn', label: 'Refund requested' };
    if (t.status === 'pending') return { tone: 'warn', label: 'Pending' };
    if (t.status === 'refunded') return { tone: 'grey', label: 'Refunded' };
    return t.refundedAmount > 0 && t.refundedAmount < t.amount ? { tone: 'warn', label: 'Part-refunded' } : { tone: 'ok', label: 'Paid' };
  }
}
