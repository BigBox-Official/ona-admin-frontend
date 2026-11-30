import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, EMPTY, switchMap, tap } from 'rxjs';
import { AdminService, AdminUserEntity, PaginationMeta, UserRole } from '../../../sdk/ona-api';
import { AdminStatsService } from '../../../shared/services/admin/admin-stats.service';
import { unwrapPage } from '../../../utils/api';
import { accountName, formatPhone, initialsOf, PROVIDER_LABELS, USER_STATUS } from '../../../utils/format';
import { relativeTime, shortDate } from '../../../utils/relative-time';
import { ApiError } from '../../../utils/types/models/api.model';
import { Constant } from '../../../utils/constants/contants';

type Status = 'active' | 'suspended' | 'deleted' | 'purged';
const STATUSES: Status[] = ['active', 'suspended', 'deleted', 'purged'];

/**
 * Accounts: search, role and status filters, a table where the whole row opens the account, and numbered pages with a
 * "Rows per page" dropdown. The filters, the page and the size live in the address (`?status=suspended&page=3&size=50`), so
 * Home's links, reload and the back button work; typing in the search box waits a moment before it asks.
 */
@Component({
  selector: 'ona-accounts',
  standalone: false,
  templateUrl: './accounts.component.html',
  styleUrl: './accounts.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountsComponent implements OnInit {
  private readonly adminApi = inject(AdminService);
  private readonly adminStats = inject(AdminStatsService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // The filters, bound from the query string.
  readonly search = input<string>();
  readonly role = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();

  protected readonly searchBox = new FormControl('', { nonNullable: true });
  protected readonly roleFilter = computed(() => (this.role() === 'USER' || this.role() === 'ADMIN' ? this.role() as UserRole : undefined));
  protected readonly statusFilter = computed(() => STATUSES.find((s) => s === this.status()));
  private readonly term = computed(() => (this.search() ?? '').trim());
  protected readonly pageNo = computed(() => Math.max(1, Math.floor(Number(this.page())) || 1));
  protected readonly limit = computed(() => (Constant.PAGE_SIZES.includes(Number(this.size())) ? Number(this.size()) : Constant.PAGE_SIZE));

  protected readonly items = signal<AdminUserEntity[]>([]);
  protected readonly pagination = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly roles = [{ key: undefined, label: 'All roles' }, { key: UserRole.USER, label: 'Users' }, { key: UserRole.ADMIN, label: 'Admins' }];
  protected readonly statuses = computed(() => {
    const users = this.adminStats.stats()?.users;
    const count = (key: Status | undefined) => !users ? null : key === undefined ? users.total : users[key];
    return [{ key: undefined, label: 'All' }, ...STATUSES.map((key) => ({ key, label: USER_STATUS[key].label }))]
      .map((s) => ({ ...s, count: count(s.key as Status | undefined) }));
  });

  protected readonly total = computed(() => this.adminStats.stats()?.users.total);
  protected readonly filtered = computed(() => !!this.term() || !!this.roleFilter() || !!this.statusFilter());

  protected readonly name = accountName;
  protected readonly initials = initialsOf;
  protected readonly phone = formatPhone;
  protected readonly statusOf = (status: string) => USER_STATUS[status];
  protected readonly providerLabel = (provider: string) => PROVIDER_LABELS[provider] ?? provider;
  protected readonly lastSeen = (iso: string | null) => relativeTime(iso);
  protected readonly date = shortDate;

  constructor() {
    this.adminStats.ensureLoaded();

    // A new filter, page or size asks again; a filter or size change also goes back to page 1 (see setFilter, setSize).
    toObservable(computed(() => ({ search: this.term(), role: this.roleFilter(), status: this.statusFilter(), page: this.pageNo(), limit: this.limit() }))).pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap((query) => this.adminApi.adminUsersControllerListV1({ ...query, search: query.search || undefined }).pipe(
        unwrapPage<AdminUserEntity>(),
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

  protected setFilter(change: { search?: string | null; role?: string | null; status?: string | null }) {
    this.router.navigate([], { queryParams: { ...change, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected setPage(page: number) {
    this.router.navigate([], { queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
  }

  protected setSize(size: number) {
    this.router.navigate([], { queryParams: { size: size === Constant.PAGE_SIZE ? null : size, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected open(id: string) {
    this.router.navigate(['/accounts', id]);
  }
}
