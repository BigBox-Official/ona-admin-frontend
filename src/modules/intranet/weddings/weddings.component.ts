import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, EMPTY, switchMap, tap } from 'rxjs';
import { AdminService, AdminWeddingEntity, PaginationMeta } from '../../../sdk/ona-api';
import { AdminStatsService } from '../../../shared/services/admin/admin-stats.service';
import { unwrapPage } from '../../../utils/api';
import { Constant } from '../../../utils/constants/contants';
import { WEDDING_STATUS } from '../../../utils/format';
import { dayDate, dayDateShort, shortDate } from '../../../utils/relative-time';
import { ApiError } from '../../../utils/types/models/api.model';

type Status = 'active' | 'suspended' | 'offline';
const STATUSES: Status[] = ['active', 'suspended', 'offline'];

/**
 * Weddings: search (both names, the link name, an old link name, or an exact id), status chips with counts, and a table
 * where the whole row opens the wedding. Like Accounts, the filters, the page and the size live in the address (numbered pages).
 */
@Component({
  selector: 'ona-weddings',
  standalone: false,
  templateUrl: './weddings.component.html',
  styleUrl: './weddings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeddingsComponent implements OnInit {
  private readonly adminApi = inject(AdminService);
  private readonly adminStats = inject(AdminStatsService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly search = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();

  protected readonly searchBox = new FormControl('', { nonNullable: true });
  protected readonly statusFilter = computed(() => STATUSES.find((s) => s === this.status()));
  private readonly term = computed(() => (this.search() ?? '').trim());
  protected readonly pageNo = computed(() => Math.max(1, Math.floor(Number(this.page())) || 1));
  protected readonly limit = computed(() => (Constant.PAGE_SIZES.includes(Number(this.size())) ? Number(this.size()) : Constant.PAGE_SIZE));

  protected readonly items = signal<AdminWeddingEntity[]>([]);
  protected readonly pagination = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly statuses = computed(() => {
    const weddings = this.adminStats.stats()?.weddings;
    const count = (key: Status | undefined) => !weddings ? null : key === undefined ? weddings.total : weddings[key];
    return [{ key: undefined, label: 'All' }, ...STATUSES.map((key) => ({ key, label: WEDDING_STATUS[key].label }))]
      .map((s) => ({ ...s, count: count(s.key as Status | undefined) }));
  });
  protected readonly total = computed(() => this.adminStats.stats()?.weddings.total);
  protected readonly live = computed(() => this.adminStats.stats()?.invitations.live);

  protected readonly statusOf = (status: string) => WEDDING_STATUS[status];
  protected readonly monogram = (w: AdminWeddingEntity) => `${w.nameA[0] ?? ''}&${w.nameB[0] ?? ''}`;
  protected readonly day = dayDate;
  protected readonly dayShort = dayDateShort;
  protected readonly date = shortDate;

  constructor() {
    this.adminStats.ensureLoaded();

    toObservable(computed(() => ({ search: this.term(), status: this.statusFilter(), page: this.pageNo(), limit: this.limit() }))).pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap((query) => this.adminApi.adminWeddingsControllerListV1({ ...query, search: query.search || undefined }).pipe(
        unwrapPage<AdminWeddingEntity>(),
        catchError((failure: unknown) => {
          this.error.set(ApiError.from(failure).message);
          this.items.set([]);
          this.pagination.set(null);
          this.loading.set(false);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((page) => {
      this.items.set(page.items);
      this.pagination.set(page.pagination);
      this.loading.set(false);
    });

    this.searchBox.valueChanges.pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.setFilter({ search: value.trim() || null }));
  }

  ngOnInit() {
    this.searchBox.setValue(this.search() ?? '', { emitEvent: false });
  }

  protected setFilter(change: { search?: string | null; status?: string | null }) {
    this.router.navigate([], { queryParams: { ...change, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected setPage(page: number) {
    this.router.navigate([], { queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
  }

  protected setSize(size: number) {
    this.router.navigate([], { queryParams: { size: size === Constant.PAGE_SIZE ? null : size, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected open(id: string) {
    this.router.navigate(['/weddings', id]);
  }
}
