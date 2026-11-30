import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, EMPTY, switchMap, tap } from 'rxjs';
import { AdminKeepsakeListItemEntity, AdminService, KeepsakeStatus, PaginationMeta } from '../../../../sdk/ona-api';
import { unwrapPage } from '../../../../utils/api';
import { Constant } from '../../../../utils/constants/contants';
import { KEEPSAKE_STATUS } from '../../../../utils/format';
import { shortDateTime } from '../../../../utils/relative-time';
import { ApiError } from '../../../../utils/types/models/api.model';

const STATUSES: KeepsakeStatus[] = [KeepsakeStatus.READY, KeepsakeStatus.MAKING, KeepsakeStatus.QUEUED, KeepsakeStatus.FAILED, KeepsakeStatus.EXPIRED];

/** Jobs: guest book PDFs across every wedding, newest first, filtered by status (Home's "failed" link lands here). No files, ever. */
@Component({
  selector: 'ona-keepsake-jobs',
  standalone: false,
  templateUrl: './keepsake-jobs.component.html',
  styleUrl: './keepsake-jobs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KeepsakeJobsComponent {
  private readonly adminApi = inject(AdminService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** The status filter, from the address. */
  readonly status = input<string>();
  protected readonly statusFilter = computed(() => STATUSES.find((s) => s === this.status()));
  readonly page = input<string>();
  readonly size = input<string>();
  protected readonly pageNo = computed(() => Math.max(1, Math.floor(Number(this.page())) || 1));
  protected readonly limit = computed(() => (Constant.PAGE_SIZES.includes(Number(this.size())) ? Number(this.size()) : Constant.PAGE_SIZE));

  protected readonly items = signal<AdminKeepsakeListItemEntity[]>([]);
  protected readonly pagination = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly statuses = STATUSES.map((key) => ({ key, label: KEEPSAKE_STATUS[key].label }));
  protected readonly statusOf = (status: string) => KEEPSAKE_STATUS[status] ?? { tone: 'grey', label: status };
  protected readonly dateTime = shortDateTime;

  constructor() {
    toObservable(computed(() => ({ status: this.statusFilter(), page: this.pageNo(), limit: this.limit() }))).pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap((query) => this.adminApi.adminKeepsakesControllerListV1(query).pipe(
        unwrapPage<AdminKeepsakeListItemEntity>(),
        catchError((failure: unknown) => {
          this.error.set(ApiError.from(failure).message);
          this.items.set([]);
          this.loading.set(false);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((page) => { this.items.set(page.items); this.pagination.set(page.pagination); this.loading.set(false); });
  }

  protected setStatus(value: string) {
    // Keep the tab in the address: without a status, an address with no tab means Prices.
    this.router.navigate([], { queryParams: { tab: 'jobs', status: value || null, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected setPage(page: number) {
    this.router.navigate([], { queryParams: { tab: 'jobs', page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
  }

  protected setSize(size: number) {
    this.router.navigate([], { queryParams: { tab: 'jobs', size: size === Constant.PAGE_SIZE ? null : size, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected open(weddingId: string) {
    this.router.navigate(['/weddings', weddingId]);
  }
}
