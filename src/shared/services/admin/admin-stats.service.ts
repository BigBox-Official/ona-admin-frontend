import { computed, inject, Injectable, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AdminService, PlatformStatsEntity } from '../../../sdk/ona-api';
import { unwrap } from '../../../utils/api';
import { ApiError } from '../../../utils/types/models/api.model';

/**
 * `GET /admin/stats`, counted live on each call. One copy is shared: the signed-in layout loads it once (the sidebar's
 * counts), Home shows it and its Refresh asks again. It's never polled.
 */
@Injectable({
  providedIn: 'root',
})
export class AdminStatsService {
  private readonly adminApi = inject(AdminService);

  readonly stats = signal<PlatformStatsEntity | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly suspendedAccounts = computed(() => this.stats()?.users.suspended ?? 0);
  readonly suspendedWeddings = computed(() => this.stats()?.weddings.suspended ?? 0);

  /** Loads once; later callers get what's there. */
  ensureLoaded() {
    if (!this.stats() && !this.loading()) this.refresh();
  }

  refresh() {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    this.adminApi.statsControllerGetV1().pipe(unwrap<PlatformStatsEntity>(), finalize(() => this.loading.set(false))).subscribe({
      next: (stats) => this.stats.set(stats),
      error: (error: unknown) => this.error.set(ApiError.from(error).message),
    });
  }

  clear() {
    this.stats.set(null);
    this.error.set(null);
  }
}
