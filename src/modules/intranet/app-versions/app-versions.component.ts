import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AdminAppVersionEntity, AdminService } from '../../../sdk/ona-api';
import { unwrap } from '../../../utils/api';
import { relativeTime } from '../../../utils/relative-time';
import { ApiError } from '../../../utils/types/models/api.model';

/** Where each phone app is sold, for the words on the cards. */
export const STORES: Record<AdminAppVersionEntity['platform'], { name: string; store: string }> = {
  ios: { name: 'iPhone', store: 'App Store' },
  android: { name: 'Android', store: 'Google Play' },
};

/**
 * App versions (DESIGN §19.23): an iPhone and an Android card (Latest, Required, What's new, when it changed, Change) and a note
 * about the web app, which has nothing to set. The API sends ids for who changed it, not names, so the cards say when only.
 */
@Component({
  selector: 'ona-app-versions',
  standalone: false,
  templateUrl: './app-versions.component.html',
  styleUrl: './app-versions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppVersionsComponent implements OnInit {
  private readonly adminApi = inject(AdminService);

  protected readonly versions = signal<AdminAppVersionEntity[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly changeOpen = signal(false);
  protected readonly changing = signal<AdminAppVersionEntity | null>(null);

  protected readonly stores = STORES;
  protected readonly ago = (iso: string | null | undefined) => relativeTime(iso);

  ngOnInit() {
    this.load();
  }

  protected load() {
    this.error.set('');
    this.loading.set(true);
    this.adminApi.adminAppVersionsControllerListV1().pipe(unwrap<AdminAppVersionEntity[]>(), finalize(() => this.loading.set(false))).subscribe({
      next: (versions) => this.versions.set(versions),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  protected change(version: AdminAppVersionEntity) {
    this.changing.set(version);
    this.changeOpen.set(true);
  }

  protected saved(updated: AdminAppVersionEntity) {
    this.versions.update((list) => list.map((v) => (v.platform === updated.platform ? updated : v)));
  }
}
