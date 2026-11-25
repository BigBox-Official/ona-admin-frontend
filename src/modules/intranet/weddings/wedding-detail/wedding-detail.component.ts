import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { catchError, EMPTY, finalize, switchMap, tap } from 'rxjs';
import { AdminService, AdminWeddingDetailEntity } from '../../../../sdk/ona-api';
import { AdminStatsService } from '../../../../shared/services/admin/admin-stats.service';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { UtilityService } from '../../../../shared/services/utility/utility.service';
import { unwrap } from '../../../../utils/api';
import { WEDDING_STATUS } from '../../../../utils/format';
import { ApiError } from '../../../../utils/types/models/api.model';
import { GuestSummary } from '../../../../utils/types/models/wedding.model';

type Tab = 'overview' | 'people' | 'guests' | 'keepsakes' | 'history';

/**
 * One wedding: status, the link and id, Suspend or Lift suspension, and five tabs. The guest list is its own gated
 * tab and nothing in this component asks for it. Suspending confirms what will happen, needs a reason of 10 characters
 * or more, and says how it's logged.
 */
@Component({
  selector: 'ona-wedding-detail',
  standalone: false,
  templateUrl: './wedding-detail.component.html',
  styleUrl: './wedding-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeddingDetailComponent {
  private readonly adminApi = inject(AdminService);
  private readonly adminStats = inject(AdminStatsService);
  private readonly toastr = inject(ToastrService);
  private readonly utility = inject(UtilityService);
  private readonly destroyRef = inject(DestroyRef);

  /** The `:id` in the address. */
  readonly id = input.required<string>();

  protected readonly wedding = signal<AdminWeddingDetailEntity | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly tab = signal<Tab>('overview');

  protected readonly name = computed(() => { const w = this.wedding(); return w ? `${w.nameA} & ${w.nameB}` : ''; });
  protected readonly monogram = computed(() => { const w = this.wedding(); return w ? `${w.nameA[0] ?? ''}&${w.nameB[0] ?? ''}` : ''; });
  protected readonly status = computed(() => WEDDING_STATUS[this.wedding()?.status ?? 'active']);
  protected readonly suspended = computed(() => this.wedding()?.status === 'suspended');
  /** The retention purge has run when the wedding carries its stored summary. */
  protected readonly guestsDeleted = computed(() => !!this.wedding()?.guestSummary);
  protected readonly guestsDeletedOn = computed(() => (this.wedding()?.guestSummary as GuestSummary | null)?.guestsDeletedOn ?? null);

  /** The couple's link, on the same site as the open links the API gives (it doesn't send the site on its own). */
  protected readonly linkBase = computed(() => {
    const url = this.wedding()?.invitations[0]?.url;
    try { return url ? new URL(url).origin : null; } catch { return null; }
  });

  // ---- Suspend / lift ----
  protected readonly dialogOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');
  protected readonly reason = new FormControl('', { nonNullable: true });
  private readonly reasonText = toSignal(this.reason.valueChanges, { initialValue: '' });
  protected readonly canConfirm = computed(() => this.suspended() || this.reasonText().trim().length >= 10);

  protected readonly effects = computed(() => this.suspended()
    ? [
      'Guest links work again and replies reopen.',
      'Hosts can make changes again; pending helper invites that were sent before still need resending.',
    ]
    : [
      '**Every guest link** (open, group, personal, edit) answers the same 404 as a dead link, and replies are refused.',
      'Hosts and helpers can still open it and export, but every change is refused. They see a “paused by Ona” banner, never your reason.',
      'Pending helper invites stop working. The retention purge still runs on schedule.',
      'The owner’s account isn’t touched. Suspend it separately if needed.',
    ]);

  constructor() {
    toObservable(this.id).pipe(
      tap(() => { this.loading.set(true); this.error.set(''); this.wedding.set(null); this.tab.set('overview'); }),
      switchMap((id) => this.adminApi.adminWeddingsControllerDetailV1({ id }).pipe(
        unwrap<AdminWeddingDetailEntity>(),
        catchError((failure: unknown) => {
          const apiError = ApiError.from(failure);
          this.error.set(apiError.statusCode === 404 ? 'That wedding doesn’t exist.' : apiError.message);
          this.loading.set(false);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((wedding) => { this.wedding.set(wedding); this.loading.set(false); });
  }

  protected copyId() {
    this.utility.copyToClipboard(this.id(), 'Wedding id copied');
  }

  protected begin() {
    this.reason.reset('');
    this.actionError.set('');
    this.dialogOpen.set(true);
  }

  protected confirm() {
    const wedding = this.wedding();
    if (!wedding) return;
    const id = wedding.id;
    const suspending = !this.suspended();
    this.busy.set(true);
    this.actionError.set('');

    const request = suspending
      ? this.adminApi.adminWeddingsControllerSuspendV1({ id, body: { reason: this.reason.value.trim() } })
      : this.adminApi.adminWeddingsControllerUnsuspendV1({ id });

    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.dialogOpen.set(false);
        this.toastr.showSuccess(suspending ? `${this.name()} is suspended` : 'Suspension lifted');
        this.reload();
        this.adminStats.refresh();
      },
      error: (failure: unknown) => this.actionError.set(ApiError.from(failure).message),
    });
  }

  /** Read the wedding again (after a suspension, or a keepsake design was unlocked or locked). */
  protected reload() {
    this.adminApi.adminWeddingsControllerDetailV1({ id: this.id() }).pipe(unwrap<AdminWeddingDetailEntity>()).subscribe({
      next: (wedding) => this.wedding.set(wedding),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }
}
