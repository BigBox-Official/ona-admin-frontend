import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, EMPTY, map, Subject, switchMap, tap } from 'rxjs';
import { AdminGuestEntity, AdminGuestRecordEntity, AdminInvitationEntity, AdminService, PaginationMeta } from '../../../../sdk/ona-api';
import { AuthenticationService } from '../../../../shared/services/authentication/authentication.service';
import { unwrapPage } from '../../../../utils/api';
import { Constant } from '../../../../utils/constants/contants';
import { DIET_LABELS, eventName, formatPhone, initialsOf, SIDE_LABELS, SOURCE_LABELS } from '../../../../utils/format';
import { relativeTime, shortDate } from '../../../../utils/relative-time';
import { ApiError } from '../../../../utils/types/models/api.model';

/**
 * The guest list, gated and logged (CLAUDE.md invariant 2). Nothing is fetched until **Show the guest list** is pressed;
 * that request carries `opened`, so the API always logs a new look. Turning pages or changing the size is the same look
 * (the API logs nothing more); each search and the "include removed" toggle is logged again. Pages already shown are kept
 * here, in memory, so going back to one doesn't ask again. The list lives in this component only: leaving the tab forgets
 * it and the gate comes back. Personal and edit links are never sent by the API, so there is nothing here to hide.
 */
@Component({
  selector: 'ona-wedding-guests',
  standalone: false,
  templateUrl: './wedding-guests.component.html',
  styleUrl: './wedding-guests.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeddingGuestsComponent {
  private readonly adminApi = inject(AdminService);
  private readonly auth = inject(AuthenticationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly weddingId = input.required<string>();
  readonly weddingName = input.required<string>();
  readonly invitations = input.required<AdminInvitationEntity[]>();
  /** The retention purge has deleted the guests (and when, if the API says). */
  readonly deleted = input(false);
  readonly deletedOn = input<string | null>(null);

  protected readonly opened = signal(false);
  protected readonly parties = signal<AdminGuestEntity[]>([]);
  protected readonly pagination = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(false);
  protected readonly page = signal(1);
  protected readonly size = signal(Constant.PAGE_SIZE);
  protected readonly error = signal('');
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());

  protected readonly searchBox = new FormControl('', { nonNullable: true });
  protected readonly includeRemoved = signal(false);

  protected readonly admin = computed(() => this.auth.user()?.name ?? this.auth.user()?.email ?? 'You');
  protected readonly total = computed(() => this.pagination()?.total ?? 0);

  protected readonly side = (side: string) => SIDE_LABELS[side] ?? side;
  protected readonly source = (source: string) => SOURCE_LABELS[source] ?? source;
  protected readonly phone = formatPhone;
  protected readonly initials = initialsOf;
  protected readonly date = shortDate;
  protected readonly ago = (iso: string | null) => relativeTime(iso);

  /** Pages already shown for this search, so going back to one asks the API (and the log) for nothing. */
  private readonly seen = new Map<number, AdminGuestEntity[]>();
  /** A newer request cancels one still on its way. */
  private readonly request$ = new Subject<{ page: number; opened: boolean }>();

  constructor() {
    this.request$.pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap((request) => this.adminApi.adminWeddingsControllerGuestsV1(this.params(request)).pipe(
        unwrapPage<AdminGuestEntity>(),
        map((result) => ({ page: request.page, result })),
        catchError((failure: unknown) => {
          this.error.set(ApiError.from(failure).message);
          this.loading.set(false);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(({ page, result }) => {
      this.seen.set(page, result.items);
      this.page.set(page);
      this.parties.set(result.items);
      this.pagination.set(result.pagination);
      this.expanded.set(new Set());
      this.loading.set(false);
    });

    // Each search is its own logged request, so wait until the typing stops.
    this.searchBox.valueChanges.pipe(debounceTime(500), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => { if (this.opened()) this.fresh(); });
  }

  /** The one place the guest list is first requested: the button, nothing else. */
  protected show() {
    this.opened.set(true);
    this.fresh(true);
  }

  protected toggleRemoved(checked: boolean) {
    this.includeRemoved.set(checked);
    this.fresh();
  }

  protected resize(size: number) {
    this.size.set(size);
    this.fresh();
  }

  /** A page, from memory if it was already shown, otherwise from the API. */
  protected goTo(page: number) {
    const kept = this.seen.get(page);
    if (!kept) { this.request$.next({ page, opened: false }); return; }
    this.page.set(page);
    this.parties.set(kept);
    this.expanded.set(new Set());
  }

  protected toggle(id: string) {
    this.expanded.update((open) => { const next = new Set(open); if (!next.delete(id)) next.add(id); return next; });
  }

  protected eventLabel(invitationId: string): string {
    const invitation = this.invitations().find((i) => i.id === invitationId);
    return invitation ? eventName(invitation) : 'Event';
  }

  /** The reply badge for one event: coming (with how many), can't come, opened, or still awaiting. */
  protected reply(record: AdminGuestRecordEntity): { tone: string; label: string } {
    if (record.response === 'attending') return { tone: 'ok', label: `Coming · ${record.attending}` };
    if (record.response === 'declined') return { tone: 'plum', label: 'Can’t come' };
    if (record.pendingApproval) return { tone: 'grey', label: 'Needs approval' };
    return record.firstOpenedAt ? { tone: 'warn', label: 'Opened' } : { tone: 'warn', label: 'Awaiting' };
  }

  /** Diets in words; "Other" shows what the guest wrote. */
  protected diets(diet: string[], note: string | null): string {
    return diet.map((d) => d === 'other' ? (note || 'Other') : (DIET_LABELS[d] ?? d)).join(', ');
  }

  protected songText(song: AdminGuestRecordEntity['song']): string {
    const raw = song?.['rawText'];
    return typeof raw === 'string' ? raw : '';
  }

  /** A new search, filter or size: what was kept no longer applies, so start at page 1. `opened` marks a look the API must log. */
  private fresh(opened = false) {
    this.seen.clear();
    this.request$.next({ page: 1, opened });
  }

  private params(request: { page: number; opened: boolean }) {
    return {
      id: this.weddingId(), search: this.searchBox.value.trim() || undefined, includeRemoved: this.includeRemoved() || undefined,
      page: request.page, limit: this.size(), opened: request.opened || undefined,
    };
  }
}
