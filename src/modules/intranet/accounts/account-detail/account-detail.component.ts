import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { catchError, EMPTY, finalize, Observable, switchMap, tap } from 'rxjs';
import {
  AdminService, AdminSessionEntity, AdminUserDetailEntity, DeletionPreviewWeddingEntity, RoleChangedEntity, SignedOutEntity,
  TemporaryPasswordEntity, UserRole
} from '../../../../sdk/ona-api';
import { AdminStatsService } from '../../../../shared/services/admin/admin-stats.service';
import { AuthenticationService } from '../../../../shared/services/authentication/authentication.service';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { UtilityService } from '../../../../shared/services/utility/utility.service';
import { unwrap } from '../../../../utils/api';
import { accountName, initialsOf, USER_STATUS } from '../../../../utils/format';
import { ApiError } from '../../../../utils/types/models/api.model';
import { AccountAction, actionConfig } from '../account-actions';

type Tab = 'overview' | 'devices' | 'weddings' | 'history';

interface ActionButton { key: AccountAction; label: string; danger?: boolean; why: string | null; }

/**
 * One account: who they are, the actions on them, and four tabs. Rules the API enforces show as disabled buttons with
 * the reason on hover or focus, so nobody presses something that will fail. Every change confirms what will happen and
 * says how it's logged. A temporary password is shown once, in its own dialog, and gone when that closes.
 */
@Component({
  selector: 'ona-account-detail',
  standalone: false,
  templateUrl: './account-detail.component.html',
  styleUrl: './account-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetailComponent {
  private readonly adminApi = inject(AdminService);
  private readonly adminStats = inject(AdminStatsService);
  private readonly auth = inject(AuthenticationService);
  private readonly toastr = inject(ToastrService);
  private readonly utility = inject(UtilityService);
  private readonly destroyRef = inject(DestroyRef);

  /** The `:id` in the address. */
  readonly id = input.required<string>();

  protected readonly user = signal<AdminUserDetailEntity | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly tab = signal<Tab>('overview');

  protected readonly name = computed(() => { const u = this.user(); return u ? accountName(u) : ''; });
  protected readonly initials = computed(() => initialsOf(this.user()?.name));
  protected readonly isAdmin = computed(() => this.user()?.role === 'ADMIN');
  protected readonly isYou = computed(() => !!this.user() && this.user()?.id === this.auth.user()?.id);
  protected readonly status = computed(() => USER_STATUS[this.user()?.status ?? 'active']);

  /** Your own account and purged ones can't be changed at all. */
  protected readonly blocked = computed(() => {
    const u = this.user();
    if (this.isYou()) return 'You can’t change your own account';
    return u?.status === 'purged' ? 'Purged accounts can’t be changed' : null;
  });

  protected readonly actions = computed<ActionButton[]>(() => {
    const u = this.user();
    if (!u) return [];
    const blocked = this.blocked();
    const admin = u.role === 'ADMIN';
    const buttons: ActionButton[] = admin
      ? [
        { key: 'reset-password', label: 'Reset password', why: blocked },
        { key: 'reset-two-step', label: 'Reset two-step', why: blocked ?? (u.adminPassword.twoStep?.state === 'on' ? null : 'Two-step isn’t set up yet') },
        { key: 'demote', label: 'Remove admin', why: blocked },
      ]
      : [{ key: 'promote', label: 'Make admin', why: blocked ?? (u.status === 'active' ? null : 'Only an active account can be made an admin') }];

    buttons.push({ key: 'sign-out', label: 'Sign out everywhere', why: blocked ?? (u.sessions.length ? null : 'No signed-in devices') });
    buttons.push(u.status === 'suspended'
      ? { key: 'unsuspend', label: 'Lift suspension', why: blocked }
      : { key: 'suspend', label: 'Suspend', why: blocked ?? (admin ? 'Remove admin first' : null) });
    buttons.push({
      key: 'delete', label: 'Delete account', danger: true,
      why: blocked ?? (admin ? 'Remove admin first' : u.status === 'deleted' ? 'Already deleted; it’s purged after 30 days' : null),
    });
    return buttons;
  });

  // ---- The confirmation ----
  protected readonly action = signal<AccountAction | null>(null);
  protected readonly dialogOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');
  protected readonly session = signal<AdminSessionEntity | null>(null);
  protected readonly preview = signal<DeletionPreviewWeddingEntity[] | null>(null);

  protected readonly reason = new FormControl('', { nonNullable: true });
  protected readonly typed = new FormControl('', { nonNullable: true });
  private readonly reasonText = toSignal(this.reason.valueChanges, { initialValue: '' });
  private readonly typedText = toSignal(this.typed.valueChanges, { initialValue: '' });

  protected readonly config = computed(() => {
    const u = this.user();
    const a = this.action();
    return u && a ? actionConfig(a, u, { session: this.session(), preview: this.preview() }) : null;
  });

  protected readonly canConfirm = computed(() => {
    switch (this.action()) {
      case 'suspend': return this.reasonText().trim().length >= 10;
      case 'delete': return this.typedText() === 'DELETE' && this.preview() !== null;
      default: return true;
    }
  });

  // ---- A temporary password: shown once, forgotten on close ----
  protected readonly tempOpen = signal(false);
  protected readonly temp = signal<string | null>(null);

  constructor() {
    toObservable(this.id).pipe(
      tap(() => { this.loading.set(true); this.error.set(''); this.user.set(null); this.tab.set('overview'); }),
      switchMap((id) => this.adminApi.adminUsersControllerDetailV1({ id }).pipe(
        unwrap<AdminUserDetailEntity>(),
        catchError((failure: unknown) => {
          const apiError = ApiError.from(failure);
          this.error.set(apiError.statusCode === 404 ? 'That account doesn’t exist.' : apiError.message);
          this.loading.set(false);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((user) => { this.user.set(user); this.loading.set(false); });
  }

  protected copyId() {
    this.utility.copyToClipboard(this.id(), 'Account id copied');
  }

  protected begin(action: AccountAction, session: AdminSessionEntity | null = null) {
    this.action.set(action);
    this.session.set(session);
    this.preview.set(null);
    this.reason.reset('');
    this.typed.reset('');
    this.actionError.set('');
    this.dialogOpen.set(true);

    // Deleting asks what would happen to each wedding first (one request, only when asked).
    if (action === 'delete') {
      this.adminApi.adminUsersControllerDeletionPreviewV1({ id: this.id() }).pipe(unwrap<DeletionPreviewWeddingEntity[]>()).subscribe({
        next: (preview) => this.preview.set(preview),
        error: (failure: unknown) => this.actionError.set(ApiError.from(failure).message),
      });
    }
  }

  protected confirm() {
    const u = this.user();
    const action = this.action();
    if (!u || !action) return;
    const id = u.id;
    const name = this.name();

    switch (action) {
      case 'promote':
        if (!u.email && !u.phone) { this.dialogOpen.set(false); return; }
        this.run(this.adminApi.adminUsersControllerChangeRoleV1({ id, body: { role: UserRole.ADMIN } }).pipe(unwrap<RoleChangedEntity>()), true, (result) => {
          if (result.temporaryPassword) this.showTemp(result.temporaryPassword);
          else this.toastr.showSuccess(`${name} is now an admin`);
        });
        break;
      case 'demote':
        this.run(this.adminApi.adminUsersControllerChangeRoleV1({ id, body: { role: UserRole.USER } }).pipe(unwrap<RoleChangedEntity>()), true,
          () => this.toastr.showSuccess(`${name} is no longer an admin`));
        break;
      case 'reset-password':
        this.run(this.adminApi.adminUsersControllerResetAdminPasswordV1({ id }).pipe(unwrap<TemporaryPasswordEntity>()), false,
          (result) => this.showTemp(result));
        break;
      case 'reset-two-step':
        this.run(this.adminApi.adminUsersControllerResetTwoStepV1({ id }), false,
          () => this.toastr.showSuccess(`${name} will set up two-step at next sign-in`));
        break;
      case 'sign-out':
        this.run(this.adminApi.adminUsersControllerSignOutV1({ id }).pipe(unwrap<SignedOutEntity>()), false,
          (result) => this.toastr.showSuccess(`Signed out of ${result.count} device${result.count === 1 ? '' : 's'}`));
        break;
      case 'suspend':
        this.run(this.adminApi.adminUsersControllerSuspendV1({ id, body: { reason: this.reason.value.trim() } }), true,
          () => this.toastr.showSuccess(`${name} is suspended`));
        break;
      case 'unsuspend':
        this.run(this.adminApi.adminUsersControllerUnsuspendV1({ id }), true, () => this.toastr.showSuccess('Suspension lifted'));
        break;
      case 'delete':
        this.run(this.adminApi.adminUsersControllerDeleteV1({ id, body: { confirm: 'DELETE' } }), true,
          () => this.toastr.showSuccess(`${name}’s account is deleted`));
        break;
      case 'revoke': {
        const session = this.session();
        if (!session) return;
        this.run(this.adminApi.adminUsersControllerRevokeSessionV1({ id, sessionId: session.id }), false,
          () => this.toastr.showSuccess(`${session.deviceName ?? 'Device'} signed out`));
        break;
      }
    }
  }

  /** Does the change, closes the dialog, then reads the account again (and the sidebar's counts when they can have moved). */
  private run<T>(request: Observable<T>, countsMove: boolean, done: (result: T) => void) {
    this.busy.set(true);
    this.actionError.set('');
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: (result) => {
        this.dialogOpen.set(false);
        done(result);
        this.reload();
        if (countsMove) this.adminStats.refresh();
      },
      error: (failure: unknown) => this.actionError.set(ApiError.from(failure).message),
    });
  }

  private reload() {
    this.adminApi.adminUsersControllerDetailV1({ id: this.id() }).pipe(unwrap<AdminUserDetailEntity>()).subscribe({
      next: (user) => this.user.set(user),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  private showTemp(result: TemporaryPasswordEntity) {
    this.temp.set(result.temporaryPassword);
    this.tempOpen.set(true);
  }

  protected setTempOpen(open: boolean) {
    this.tempOpen.set(open);
    if (!open) this.temp.set(null);
  }
}
