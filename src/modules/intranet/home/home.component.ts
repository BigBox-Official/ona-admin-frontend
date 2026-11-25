import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { filter, finalize, interval, take } from 'rxjs';
import { AdminRevenueCurrencyEntity, AdminService, AuditAction, AuditLogEntity } from '../../../sdk/ona-api';
import { AdminStatsService } from '../../../shared/services/admin/admin-stats.service';
import { unwrap, unwrapPage } from '../../../utils/api';
import { formatMoney, PROVIDER_PAYMENT_LABELS } from '../../../utils/format';
import { relativeTime } from '../../../utils/relative-time';
import { ApiError } from '../../../utils/types/models/api.model';
import { AdminTransactionSummaryEntity, AdminRevenuePeriodEntity } from '../../../sdk/ona-api';

type Range = 'month' | 'all';

/** Midnight UTC, 29 days back: with today, thirty days. */
const thirtyDaysAgo = () => { const d = new Date(Date.now() - 29 * 86_400_000); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toISOString(); };

/**
 * Home: what needs attention, replies in the last 7 days, and the platform totals, all from one `GET /admin/stats`
 * (counted live), then the revenue from `GET /admin/transactions/summary` (one currency at a time, never added together).
 * It loads once with the layout; Refresh asks again. Nothing polls.
 */
@Component({
  selector: 'ona-home',
  standalone: false,
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  private readonly adminStats = inject(AdminStatsService);
  private readonly adminApi = inject(AdminService);

  protected readonly stats = this.adminStats.stats;
  protected readonly loading = this.adminStats.loading;
  /** The last few things admins did (the audit log's admin entries). */
  protected readonly activity = signal<AuditLogEntity[]>([]);
  protected readonly error = this.adminStats.error;

  // Revenue: per currency, for the last 30 days (by day) or all time (by month). One request; the currency is picked here.
  protected readonly range = signal<Range>('month');
  protected readonly revenue = signal<AdminRevenueCurrencyEntity[]>([]);
  protected readonly revenueLoading = signal(false);
  protected readonly revenueError = signal('');
  protected readonly pickedCurrency = signal('');
  protected readonly currency = computed(() => this.revenue().find((r) => r.currency === this.pickedCurrency()) ?? this.revenue()[0]);
  protected readonly money = formatMoney;
  protected readonly providerLabel = (provider: string) => PROVIDER_PAYMENT_LABELS[provider] ?? provider;

  /** The chart: net revenue per period, as bars (the last 12 months, or the last 30 days). */
  protected readonly bars = computed(() => {
    const c = this.currency();
    if (!c) return [];
    const periods: AdminRevenuePeriodEntity[] = c.periods.slice(-(this.range() === 'all' ? 12 : 30));
    const top = Math.max(1, ...periods.map((p) => p.netAmount));
    return periods.map((p) => ({ ...p, height: (Math.max(0, p.netAmount) / top) * 100 }));
  });

  /** Ticks so "updated 2 min ago" stays true while the page is open. */
  private readonly now = signal(Date.now());
  protected readonly updated = computed(() => relativeTime(this.stats()?.generatedAt, this.now()));

  protected readonly replies = computed(() => {
    const guests = this.stats()?.guests;
    const coming = guests?.attendingLast7Days ?? 0;
    const declined = guests?.declinedLast7Days ?? 0;
    const total = coming + declined;
    return { coming, declined, comingPct: total ? (coming / total) * 100 : 0, declinedPct: total ? (declined / total) * 100 : 0 };
  });

  protected readonly seenPct = computed(() => {
    const users = this.stats()?.users;
    return users?.active ? Math.round((users.seenLast30Days / users.active) * 100) : 0;
  });

  constructor() {
    this.adminStats.ensureLoaded();
    // One request at a time: the activity follows the numbers.
    toObservable(this.adminStats.stats).pipe(filter((stats) => !!stats), take(1), takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.loadActivity());

    interval(30_000).pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.now.set(Date.now()));
  }

  protected refresh() {
    this.adminStats.refresh();
    this.loadActivity();
  }

  private loadActivity() {
    // The revenue follows the activity: one request at a time.
    this.adminApi.auditLogsControllerListV1({ action: AuditAction.ADMIN, limit: 6 }).pipe(unwrapPage<AuditLogEntity>(), finalize(() => this.loadRevenue())).subscribe({
      next: (page) => this.activity.set(page.items),
      error: () => this.activity.set([]),   // the numbers above are the point of this screen; the list just stays empty
    });
  }

  protected setRange(range: Range) {
    if (range === this.range()) return;
    this.range.set(range);
    this.loadRevenue();
  }

  protected loadRevenue() {
    this.revenueLoading.set(true);
    this.revenueError.set('');
    const month = this.range() === 'month';
    this.adminApi.adminTransactionsControllerSummaryV1(month ? { from: thirtyDaysAgo(), groupBy: 'day' } : { groupBy: 'month' }).pipe(
      unwrap<AdminTransactionSummaryEntity>(), finalize(() => this.revenueLoading.set(false)),
    ).subscribe({
      next: (summary) => this.revenue.set(summary.currencies),
      error: (failure: unknown) => { this.revenue.set([]); this.revenueError.set(ApiError.from(failure).message); },
    });
  }
}
