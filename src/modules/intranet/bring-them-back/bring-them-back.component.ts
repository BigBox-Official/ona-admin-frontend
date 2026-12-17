import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, concat, defer, EMPTY, finalize, ignoreElements, Observable, switchMap, tap } from 'rxjs';
import { AdminService, NudgeFunnelEntity, NudgeSwitchEntity } from '../../../sdk/ona-api';
import { ToastrService } from '../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../utils/api';
import { nothingToShow, NUDGE_ANSWERS, NUDGE_PERIOD, NUDGE_PERIODS, NUDGE_STAGES, share } from '../../../utils/nudges';
import { relativeTime } from '../../../utils/relative-time';
import { ApiError } from '../../../utils/types/models/api.model';

/**
 * "Bring them back": the switch for the emails to people who stopped part-way, and whether they work, per stage, against the
 * held-back 10% (ona-api DESIGN-SYNC §25). Counts only. The period lives in the address. The switch is read first, then the
 * figures, one request at a time. When the server doesn't allow the emails the section is off: no figures are asked for.
 */
@Component({
  selector: 'ona-bring-them-back',
  standalone: false,
  templateUrl: './bring-them-back.component.html',
  styleUrl: './bring-them-back.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BringThemBackComponent implements OnInit {
  private readonly adminApi = inject(AdminService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toastr = inject(ToastrService);

  readonly days = input<string>();
  protected readonly lastDays = computed(() => (NUDGE_PERIODS.includes(Number(this.days())) ? Number(this.days()) : NUDGE_PERIOD));
  private readonly lastDays$ = toObservable(this.lastDays);

  protected readonly state = signal<NudgeSwitchEntity | null>(null);
  protected readonly stateError = signal('');
  /** False only when the server says so (`NUDGES_ENABLED`), so a failed read never switches the section off. */
  protected readonly allowed = computed(() => this.state()?.allowedByServer !== false);
  protected readonly funnel = signal<NudgeFunnelEntity | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly onOpen = signal(false);
  protected readonly offOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');

  protected readonly periods = NUDGE_PERIODS;
  protected readonly answers = NUDGE_ANSWERS;
  protected readonly share = share;
  protected readonly ago = (iso: string | null | undefined) => relativeTime(iso);

  /** Every stage in order, with its figures. */
  protected readonly rows = computed(() => {
    const stages = this.funnel()?.stages ?? [];
    return NUDGE_STAGES.flatMap((stage) => {
      const figures = stages.find((s) => s.stage === stage.key);
      return figures ? [{ ...stage, ...figures, counts: NUDGE_ANSWERS.map((a) => figures.answers.find((x) => x.answer === a.key)?.count ?? 0) }] : [];
    });
  });
  protected readonly empty = computed(() => nothingToShow(this.funnel()?.stages ?? []));
  /** Whether emails are going out: the switch knows first, the figures say the same if the switch couldn't be read. */
  protected readonly running = computed(() => this.state()?.running ?? this.funnel()?.enabled ?? true);

  ngOnInit() {
    concat(
      defer(() => this.readSwitch()).pipe(ignoreElements()),
      defer(() => (this.allowed() ? this.lastDays$.pipe(switchMap((lastDays) => this.readFunnel(lastDays))) : EMPTY)),
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  private readSwitch(): Observable<NudgeSwitchEntity> {
    this.stateError.set('');
    return this.adminApi.adminNudgesControllerGetSwitchV1().pipe(
      unwrap<NudgeSwitchEntity>(),
      tap((state) => this.state.set(state)),
      catchError((failure: unknown) => {
        this.stateError.set(ApiError.from(failure).message);
        return EMPTY;
      }),
    );
  }

  private readFunnel(lastDays: number): Observable<NudgeFunnelEntity> {
    this.error.set('');
    this.loading.set(true);
    return this.adminApi.adminNudgesControllerFunnelV1({ lastDays }).pipe(
      unwrap<NudgeFunnelEntity>(),
      tap((funnel) => this.funnel.set(funnel)),
      catchError((failure: unknown) => {
        this.funnel.set(null);
        this.error.set(ApiError.from(failure).message);
        return EMPTY;
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  protected retrySwitch() {
    this.readSwitch().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  protected retry() {
    this.readFunnel(this.lastDays()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  protected show(days: number) {
    this.router.navigate([], { queryParams: { days: days === NUDGE_PERIOD ? null : days }, queryParamsHandling: 'merge' });
  }

  protected ask(on: boolean) {
    this.actionError.set('');
    (on ? this.onOpen : this.offOpen).set(true);
  }

  protected setOn(on: boolean) {
    this.busy.set(true);
    this.actionError.set('');
    this.adminApi.adminNudgesControllerSetSwitchV1({ body: { on } }).pipe(unwrap<NudgeSwitchEntity>(), finalize(() => this.busy.set(false))).subscribe({
      next: (state) => {
        this.state.set(state);
        (on ? this.onOpen : this.offOpen).set(false);
        this.toastr.showSuccess(on ? 'Reminder emails are on' : 'Reminder emails are off');
      },
      error: (failure: unknown) => this.actionError.set(ApiError.from(failure).message),
    });
  }
}
