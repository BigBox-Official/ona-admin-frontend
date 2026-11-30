import { computed, inject, Injectable, signal } from '@angular/core';
import { finalize, Observable, tap } from 'rxjs';
import { AdminMaintenanceEntity, AdminService, SetMaintenanceDto } from '../../../sdk/ona-api';
import { unwrap } from '../../../utils/api';

/**
 * Maintenance mode (`GET` and `PUT /admin/maintenance`). One copy is shared: the signed-in layout reads it once so every page
 * can show the bar while it's on, and the Notices page turns it on and off through here so the bar follows at once. Never polled.
 */
@Injectable({
  providedIn: 'root',
})
export class MaintenanceService {
  private readonly adminApi = inject(AdminService);

  readonly state = signal<AdminMaintenanceEntity | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');

  readonly on = computed(() => this.state()?.on ?? false);

  /** Loads once; later callers get what's there. */
  ensureLoaded() {
    if (!this.state() && !this.loading()) this.refresh();
  }

  refresh() {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.adminApi.adminMaintenanceControllerGetV1().pipe(unwrap<AdminMaintenanceEntity>(), finalize(() => this.loading.set(false))).subscribe({
      next: (state) => this.state.set(state),
      // The bar is a courtesy: if this can't be read, the pages work as they did.
      error: () => this.error.set('Couldn’t check maintenance mode.'),
    });
  }

  /** Replaces the setting; the API answers with the new one. */
  set(body: SetMaintenanceDto): Observable<AdminMaintenanceEntity> {
    return this.adminApi.adminMaintenanceControllerSetV1({ body }).pipe(unwrap<AdminMaintenanceEntity>(), tap((state) => this.state.set(state)));
  }

  clear() {
    this.state.set(null);
    this.error.set('');
  }
}
