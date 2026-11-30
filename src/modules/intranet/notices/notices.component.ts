import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AdminNoticeEntity, AdminService } from '../../../sdk/ona-api';
import { MaintenanceService } from '../../../shared/services/maintenance/maintenance.service';
import { ToastrService } from '../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../utils/api';
import { dismissText, kindOf, lagosWhen, NOTICE_STATUS, noticeWhere } from '../../../utils/notices';
import { relativeTime } from '../../../utils/relative-time';
import { ApiError } from '../../../utils/types/models/api.model';

type Filter = 'all' | AdminNoticeEntity['status'];

/**
 * Notices (DESIGN §19.23): the maintenance-mode card, status chips with counts, and the table of notices with the On switch
 * (turning off has Undo; an ended notice can't be turned on until its end time changes), Edit and Delete. All notices are read
 * in one request and filtered here, so the chips can show their counts.
 */
@Component({
  selector: 'ona-notices',
  standalone: false,
  templateUrl: './notices.component.html',
  styleUrl: './notices.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoticesComponent implements OnInit {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);
  protected readonly maintenance = inject(MaintenanceService);

  protected readonly notices = signal<AdminNoticeEntity[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly filter = signal<Filter>('all');

  protected readonly chips = computed(() => {
    const all = this.notices();
    const count = (status: Filter) => (status === 'all' ? all.length : all.filter((n) => n.status === status).length);
    return (['all', 'live', 'scheduled', 'off', 'ended'] as Filter[]).map((key) => ({ key, label: key === 'all' ? 'All' : NOTICE_STATUS[key].label, count: count(key) }));
  });
  protected readonly shown = computed(() => this.notices().filter((n) => this.filter() === 'all' || n.status === this.filter()));

  // The editor, the delete confirmation and the maintenance dialogs
  protected readonly editorOpen = signal(false);
  protected readonly editing = signal<AdminNoticeEntity | null>(null);
  protected readonly deleteOpen = signal(false);
  protected readonly deleting = signal<AdminNoticeEntity | null>(null);
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');
  protected readonly maintOnOpen = signal(false);
  protected readonly maintOffOpen = signal(false);

  protected readonly kind = kindOf;
  protected readonly statusOf = (n: AdminNoticeEntity) => NOTICE_STATUS[n.status];
  protected readonly where = noticeWhere;
  protected readonly dismissing = dismissText;
  protected readonly when = lagosWhen;
  protected readonly ago = (iso: string | null | undefined) => relativeTime(iso);

  ngOnInit() {
    this.maintenance.ensureLoaded();
    this.load();
  }

  protected load() {
    this.error.set('');
    this.loading.set(true);
    this.adminApi.adminNoticesControllerListV1({ limit: 100 }).pipe(unwrap<AdminNoticeEntity[]>(), finalize(() => this.loading.set(false))).subscribe({
      next: (notices) => this.notices.set(notices),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  // ---- The On switch ----
  /** An ended notice can't be switched on, and says why; one still marked on at its end can be switched off. */
  protected cantTurnOn(n: AdminNoticeEntity): boolean {
    return n.status === 'ended' && !n.active;
  }

  protected toggle(n: AdminNoticeEntity) {
    this.setActive(n, !n.active, true);
  }

  private setActive(n: AdminNoticeEntity, active: boolean, withUndo: boolean) {
    this.adminApi.adminNoticesControllerUpdateV1({ id: n.id, body: { active } }).pipe(unwrap<AdminNoticeEntity>()).subscribe({
      next: (updated) => {
        this.replace(updated);
        if (!active && withUndo) this.toastr.showUndo(`“${n.title}” is off`, () => this.setActive(updated, true, false));
        else if (active) this.toastr.showInfo(updated.status === 'scheduled' ? `On. Shows from ${lagosWhen(updated.startsAt)}` : `“${n.title}” is live`);
        else this.toastr.showInfo(`“${n.title}” is off`);
      },
      error: (failure: unknown) => this.toastr.showDanger(ApiError.from(failure).message),
    });
  }

  private replace(updated: AdminNoticeEntity) {
    this.notices.update((list) => list.map((n) => (n.id === updated.id ? updated : n)));
  }

  // ---- New, edit, delete ----
  protected add() {
    this.editing.set(null);
    this.editorOpen.set(true);
  }

  protected edit(n: AdminNoticeEntity) {
    this.editing.set(n);
    this.editorOpen.set(true);
  }

  protected askDelete(n: AdminNoticeEntity) {
    this.deleting.set(n);
    this.actionError.set('');
    this.deleteOpen.set(true);
  }

  protected confirmDelete() {
    const n = this.deleting();
    if (!n) return;
    this.busy.set(true);
    this.actionError.set('');
    this.adminApi.adminNoticesControllerDeleteV1({ id: n.id }).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.deleteOpen.set(false);
        this.notices.update((list) => list.filter((x) => x.id !== n.id));
        this.toastr.showSuccess('Notice deleted');
      },
      error: (failure: unknown) => this.actionError.set(ApiError.from(failure).message),
    });
  }

  /** Saved from the editor: the API's copy goes into the list (or at the top for a new one). */
  protected saved(event: { notice: AdminNoticeEntity; isNew: boolean }) {
    if (event.isNew) this.notices.update((list) => [event.notice, ...list]);
    else this.replace(event.notice);
  }

  // ---- Maintenance mode ----
  protected turnMaintenanceOff() {
    this.busy.set(true);
    this.actionError.set('');
    this.maintenance.set({ on: false }).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.maintOffOpen.set(false);
        this.toastr.showSuccess('Maintenance mode is off');
      },
      error: (failure: unknown) => this.actionError.set(ApiError.from(failure).message),
    });
  }

  protected askMaintenanceOff() {
    this.actionError.set('');
    this.maintOffOpen.set(true);
  }
}
