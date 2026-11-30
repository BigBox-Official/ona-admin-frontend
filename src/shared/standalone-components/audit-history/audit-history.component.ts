import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { AdminService, AuditLogEntity, PaginationMeta } from '../../../sdk/ona-api';
import { unwrapPage } from '../../../utils/api';
import { Constant } from '../../../utils/constants/contants';
import { ApiError } from '../../../utils/types/models/api.model';
import { finalize } from 'rxjs';
import { AuditTableComponent } from '../audit-table/audit-table.component';
import { IconifyComponent } from '../iconography/iconify/iconify.component';
import { PagerComponent } from '../pager/pager.component';

/**
 * A History tab: the audit log for one account (`targetUserId`) or one wedding (`weddingId`), in numbered pages. Loaded when
 * the tab opens. The page and size live here (a tab has no address of its own), so leaving the tab starts again at page 1.
 */
@Component({
  selector: 'ona-audit-history',
  imports: [AuditTableComponent, IconifyComponent, PagerComponent],
  templateUrl: './audit-history.component.html',
  styleUrl: './audit-history.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditHistoryComponent implements OnInit {
  private readonly adminApi = inject(AdminService);

  readonly userId = input<string>();
  readonly weddingId = input<string>();

  protected readonly rows = signal<AuditLogEntity[]>([]);
  protected readonly pagination = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly page = signal(1);
  protected readonly size = signal(Constant.PAGE_SIZE);

  ngOnInit() {
    this.load();
  }

  protected goTo(page: number) {
    this.page.set(page);
    this.load();
  }

  protected resize(size: number) {
    this.size.set(size);
    this.page.set(1);
    this.load();
  }

  protected load() {
    this.loading.set(true);
    this.error.set('');

    this.adminApi.auditLogsControllerListV1({ targetUserId: this.userId(), weddingId: this.weddingId(), page: this.page(), limit: this.size() })
      .pipe(unwrapPage<AuditLogEntity>(), finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => { this.rows.set(page.items); this.pagination.set(page.pagination); },
        error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
      });
  }
}
