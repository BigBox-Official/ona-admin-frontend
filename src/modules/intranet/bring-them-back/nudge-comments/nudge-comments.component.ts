import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, switchMap, tap } from 'rxjs';
import { AdminService, NudgeCommentEntity, PaginationMeta } from '../../../../sdk/ona-api';
import { unwrapPage } from '../../../../utils/api';
import { Constant } from '../../../../utils/constants/contants';
import { lagosWhen } from '../../../../utils/notices';
import { NUDGE_STAGES } from '../../../../utils/nudges';
import { ApiError } from '../../../../utils/types/models/api.model';

/**
 * What people typed after "Something was confusing", newest first. Text from the public, so only ever shown as text. The API
 * sends no name or account. The page and size stay here; a new period starts again at page 1.
 */
@Component({
  selector: 'ona-nudge-comments',
  standalone: false,
  templateUrl: './nudge-comments.component.html',
  styleUrl: './nudge-comments.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NudgeCommentsComponent implements OnInit {
  private readonly adminApi = inject(AdminService);
  private readonly destroyRef = inject(DestroyRef);

  readonly lastDays = input.required<number>();

  protected readonly page = linkedSignal({ source: this.lastDays, computation: () => 1 });
  protected readonly size = signal(Constant.PAGE_SIZE);
  /** Bumped by Try again, to ask for the same page once more. */
  private readonly attempt = signal(0);
  private readonly query = computed(() => ({ lastDays: this.lastDays(), page: this.page(), limit: this.size(), attempt: this.attempt() }));
  private readonly query$ = toObservable(this.query);

  protected readonly rows = signal<NudgeCommentEntity[]>([]);
  protected readonly pagination = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly stageLabel = (key: string) => NUDGE_STAGES.find((s) => s.key === key)?.label ?? key;
  protected readonly when = lagosWhen;

  ngOnInit() {
    this.query$.pipe(
      switchMap(({ lastDays, page, limit }) => {
        this.loading.set(true);
        this.error.set('');
        return this.adminApi.adminNudgesControllerCommentsV1({ lastDays, page, limit }).pipe(
          unwrapPage<NudgeCommentEntity>(),
          tap((result) => {
            this.rows.set(result.items);
            this.pagination.set(result.pagination);
            this.loading.set(false);
          }),
          catchError((failure: unknown) => {
            this.error.set(ApiError.from(failure).message);
            this.loading.set(false);
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }

  protected retry() {
    this.attempt.update((n) => n + 1);
  }

  protected resize(size: number) {
    this.size.set(size);
    this.page.set(1);
  }
}
