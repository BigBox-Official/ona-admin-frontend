import { inject, Injectable, signal } from '@angular/core';
import { AdminService } from '../../../sdk/ona-api';
import { unwrapPage } from '../../../utils/api';

/**
 * How many contact messages are still new (`status=new&limit=1`, read from `pagination.total`): the count on the sidebar's
 * Messages item. Read once by the layout; the Messages page refreshes it after a change. Never polled.
 */
@Injectable({
  providedIn: 'root',
})
export class UnreadMessagesService {
  private readonly adminApi = inject(AdminService);

  readonly count = signal(0);
  private loaded = false;

  ensureLoaded() {
    if (!this.loaded) this.refresh();
  }

  refresh() {
    this.loaded = true;
    this.adminApi.adminContactMessagesControllerListV1({ status: 'new', limit: 1 }).pipe(unwrapPage<unknown>()).subscribe({
      next: (page) => this.count.set(page.pagination.total ?? 0),
      error: () => { /* a badge is a courtesy: the Messages page still works */ },
    });
  }

  clear() {
    this.count.set(0);
    this.loaded = false;
  }
}
