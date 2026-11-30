import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, EMPTY, switchMap, tap } from 'rxjs';
import { AdminService, AuditAction, AuditLogEntity, PaginationMeta } from '../../../sdk/ona-api';
import { Picked } from '../../../shared/standalone-components/entity-picker/entity-picker.component';
import { unwrapPage } from '../../../utils/api';
import { AUDIT_ACTIONS, AUDIT_OPERATIONS } from '../../../utils/audit';
import { Constant } from '../../../utils/constants/contants';
import { ApiError } from '../../../utils/types/models/api.model';

const ACTIONS = Object.values(AuditAction) as AuditAction[];

/**
 * The audit log: exports, merges, purges, keepsakes, and everything admins do or look at, newest first. Filters (action,
 * the admin operation, a wedding, who did it) combine and live in the address. A row opens a drawer with the details.
 */
@Component({
  selector: 'ona-audit-log',
  standalone: false,
  templateUrl: './audit-log.component.html',
  styleUrl: './audit-log.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditLogComponent {
  private readonly adminApi = inject(AdminService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly action = input<string>();
  readonly operation = input<string>();
  readonly weddingId = input<string>();
  readonly actorUserId = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();
  protected readonly pageNo = computed(() => Math.max(1, Math.floor(Number(this.page())) || 1));
  protected readonly limit = computed(() => (Constant.PAGE_SIZES.includes(Number(this.size())) ? Number(this.size()) : Constant.PAGE_SIZE));

  protected readonly actionFilter = computed(() => ACTIONS.find((a) => a === this.action()));
  protected readonly operationFilter = computed(() => this.actionFilter() === 'admin' && this.operation() && this.operation()! in AUDIT_OPERATIONS ? this.operation() : undefined);

  /** Labels for the chosen wedding and person (the address only holds ids). */
  private readonly labels = signal<Record<string, string>>({});
  protected readonly weddingPick = computed<Picked | null>(() => { const id = this.weddingId(); return id ? { id, label: this.labels()[id] ?? `Wedding ${id.slice(0, 8)}` } : null; });
  protected readonly actorPick = computed<Picked | null>(() => { const id = this.actorUserId(); return id ? { id, label: this.labels()[id] ?? `Account ${id.slice(0, 8)}` } : null; });
  protected readonly filtered = computed(() => !!(this.actionFilter() || this.operationFilter() || this.weddingId() || this.actorUserId()));

  protected readonly rows = signal<AuditLogEntity[]>([]);
  protected readonly pagination = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly selected = signal<AuditLogEntity | null>(null);

  protected readonly actions = ACTIONS.map((key) => ({ key, label: AUDIT_ACTIONS[key] ?? key }));
  protected readonly operations = Object.entries(AUDIT_OPERATIONS).map(([key, label]) => ({ key, label }));

  constructor() {
    toObservable(computed(() => ({
      action: this.actionFilter(), operation: this.operationFilter(), weddingId: this.weddingId() || undefined, actorUserId: this.actorUserId() || undefined,
      page: this.pageNo(), limit: this.limit(),
    }))).pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap((filters) => this.adminApi.auditLogsControllerListV1(filters).pipe(
        unwrapPage<AuditLogEntity>(),
        catchError((failure: unknown) => {
          this.error.set(ApiError.from(failure).message);
          this.rows.set([]);
          this.loading.set(false);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((page) => { this.rows.set(page.items); this.pagination.set(page.pagination); this.loading.set(false); });
  }

  protected setFilter(change: Record<string, string | null>) {
    // Changing the action starts the operation again.
    const next = 'action' in change ? { ...change, operation: null } : change;
    this.router.navigate([], { queryParams: { ...next, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected setPage(page: number) {
    this.router.navigate([], { queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
  }

  protected setSize(size: number) {
    this.router.navigate([], { queryParams: { size: size === Constant.PAGE_SIZE ? null : size, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected pick(param: 'weddingId' | 'actorUserId', picked: Picked | null) {
    if (picked) this.labels.update((labels) => ({ ...labels, [picked.id]: picked.label }));
    this.setFilter({ [param]: picked?.id ?? null });
  }

  protected clear() {
    this.router.navigate([], { queryParams: { action: null, operation: null, weddingId: null, actorUserId: null, page: null }, replaceUrl: true });
  }
}
