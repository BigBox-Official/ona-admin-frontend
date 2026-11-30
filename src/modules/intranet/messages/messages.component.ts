import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, EMPTY, of, switchMap, tap } from 'rxjs';
import { AdminService, ContactMessageEntity, PaginationMeta } from '../../../sdk/ona-api';
import { UnreadMessagesService } from '../../../shared/services/messages/unread-messages.service';
import { ToastrService } from '../../../shared/services/toast/toastr.service';
import { UtilityService } from '../../../shared/services/utility/utility.service';
import { unwrap, unwrapPage } from '../../../utils/api';
import { Constant } from '../../../utils/constants/contants';
import { isLikelySpam, MESSAGE_STATUS, MESSAGE_TOPICS, MessageStatus, MessageTopic, SPAM_BELOW } from '../../../utils/messages';
import { lagosWhen } from '../../../utils/notices';
import { relativeTime } from '../../../utils/relative-time';
import { ApiError } from '../../../utils/types/models/api.model';

const STATUSES = Object.keys(MESSAGE_STATUS) as MessageStatus[];
const TOPICS = Object.keys(MESSAGE_TOPICS) as MessageTopic[];

/**
 * Messages from the website's contact form: an inbox (newest first) and the one you're reading. What people wrote is plain text
 * from strangers, so it is only ever shown as text; the wedding link is copyable text, never a link, and nothing fetches it. There's
 * no reply here: the team email carries the sender as Reply-To, so you answer from your mail client. Opening a message doesn't mark
 * it read; the buttons do. Filters, the page and the open message live in the address.
 */
@Component({
  selector: 'ona-messages',
  standalone: false,
  templateUrl: './messages.component.html',
  styleUrl: './messages.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessagesComponent implements OnInit {
  private readonly adminApi = inject(AdminService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toastr = inject(ToastrService);
  private readonly utility = inject(UtilityService);
  protected readonly unreadMessages = inject(UnreadMessagesService);

  readonly status = input<string>();
  readonly topic = input<string>();
  readonly search = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();
  readonly id = input<string>();

  protected readonly searchBox = new FormControl('', { nonNullable: true });
  protected readonly statusFilter = computed(() => STATUSES.find((s) => s === this.status()));
  protected readonly topicFilter = computed(() => TOPICS.find((t) => t === this.topic()));
  private readonly term = computed(() => (this.search() ?? '').trim());
  protected readonly pageNo = computed(() => Math.max(1, Math.floor(Number(this.page())) || 1));
  protected readonly limit = computed(() => (Constant.PAGE_SIZES.includes(Number(this.size())) ? Number(this.size()) : Constant.PAGE_SIZE));
  protected readonly filtered = computed(() => !!(this.statusFilter() || this.topicFilter() || this.term()));

  protected readonly rows = signal<ContactMessageEntity[]>([]);
  protected readonly pagination = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  /** The open message, read from the API when the address names one; the row is shown while it loads. */
  private readonly fetched = signal<ContactMessageEntity | null>(null);
  protected readonly detailError = signal('');
  protected readonly current = computed(() => {
    const id = this.id();
    if (!id) return null;
    const fetched = this.fetched();
    return fetched?.id === id ? fetched : (this.rows().find((m) => m.id === id) ?? null);
  });

  protected readonly busy = signal(false);
  protected readonly deleteOpen = signal(false);
  protected readonly actionError = signal('');

  protected readonly topics = TOPICS.map((key) => ({ key, label: MESSAGE_TOPICS[key] }));
  protected readonly chips = computed(() => [
    { key: null, label: 'All', count: null as number | null },
    { key: 'new', label: 'New', count: this.unreadMessages.count() },
    { key: 'read', label: 'Read', count: null },
    { key: 'done', label: 'Done', count: null },
  ]);
  protected readonly statusOf = (s: MessageStatus) => MESSAGE_STATUS[s];
  protected readonly topicOf = (t: string) => MESSAGE_TOPICS[t as MessageTopic] ?? t;
  protected readonly ago = (iso: string | null | undefined) => relativeTime(iso);
  protected readonly when = lagosWhen;
  protected readonly spam = isLikelySpam;
  protected readonly spamBelow = SPAM_BELOW;
  protected readonly mailto = (email: string) => `mailto:${encodeURIComponent(email)}`;

  /** The buttons for a message's status: where it can go next. */
  protected readonly moves = (m: ContactMessageEntity): { to: MessageStatus; label: string; primary: boolean }[] =>
    m.status === 'new' ? [{ to: 'read', label: 'Mark read', primary: true }, { to: 'done', label: 'Mark done', primary: false }]
    : m.status === 'read' ? [{ to: 'done', label: 'Mark done', primary: true }, { to: 'new', label: 'Mark as new', primary: false }]
    : [{ to: 'new', label: 'Mark as new', primary: false }, { to: 'read', label: 'Back to read', primary: false }];

  constructor() {
    toObservable(computed(() => ({ status: this.statusFilter(), topic: this.topicFilter(), search: this.term() || undefined, page: this.pageNo(), limit: this.limit() }))).pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap((query) => this.adminApi.adminContactMessagesControllerListV1(query).pipe(
        unwrapPage<ContactMessageEntity>(),
        catchError((failure: unknown) => {
          this.error.set(ApiError.from(failure).message);
          this.rows.set([]);
          this.loading.set(false);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((page) => { this.rows.set(page.items); this.pagination.set(page.pagination); this.loading.set(false); });

    // The open message is read on its own, so a link to one works from any page of the list.
    toObservable(this.id).pipe(
      tap(() => { this.detailError.set(''); this.fetched.set(null); }),
      switchMap((id) => !id ? of(null) : this.adminApi.adminContactMessagesControllerGetV1({ id }).pipe(
        unwrap<ContactMessageEntity>(),
        catchError((failure: unknown) => { this.detailError.set(ApiError.from(failure).message); return of(null); }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((message) => this.fetched.set(message));

    this.searchBox.valueChanges.pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.setFilter({ search: value.trim() || null }));
  }

  ngOnInit() {
    this.searchBox.setValue(this.search() ?? '', { emitEvent: false });
  }

  // ---- The address ----
  protected setFilter(change: { status?: string | null; topic?: string | null; search?: string | null }) {
    this.router.navigate([], { queryParams: { ...change, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected setPage(page: number) {
    this.router.navigate([], { queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
  }

  protected setSize(size: number) {
    this.router.navigate([], { queryParams: { size: size === Constant.PAGE_SIZE ? null : size, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected clear() {
    this.searchBox.setValue('', { emitEvent: false });
    this.router.navigate([], { queryParams: { status: null, topic: null, search: null, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected open(message: ContactMessageEntity) {
    this.router.navigate([], { queryParams: { id: message.id }, queryParamsHandling: 'merge' });
  }

  protected closeDetail() {
    this.router.navigate([], { queryParams: { id: null }, queryParamsHandling: 'merge' });
  }

  // ---- Changing a message ----
  protected move(message: ContactMessageEntity, to: MessageStatus, withUndo = true) {
    if (this.busy()) return;
    const from = message.status;
    this.busy.set(true);
    this.adminApi.adminContactMessagesControllerUpdateV1({ id: message.id, body: { status: to } }).pipe(unwrap<ContactMessageEntity>()).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.replace(updated);
        this.unreadMessages.refresh();
        const text = `Marked ${MESSAGE_STATUS[to].label.toLowerCase()}`;
        if (withUndo) this.toastr.showUndo(text, () => this.move(updated, from, false));
        else this.toastr.showInfo(text);
      },
      error: (failure: unknown) => { this.busy.set(false); this.toastr.showDanger(ApiError.from(failure).message); },
    });
  }

  /** The API's copy goes into the list and the open message; a filter that no longer fits it keeps it until the next look. */
  private replace(updated: ContactMessageEntity) {
    this.rows.update((rows) => rows.map((m) => (m.id === updated.id ? updated : m)));
    if (this.fetched()?.id === updated.id) this.fetched.set(updated);
  }

  protected askDelete() {
    this.actionError.set('');
    this.deleteOpen.set(true);
  }

  protected confirmDelete() {
    const message = this.current();
    if (!message || this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    this.adminApi.adminContactMessagesControllerDeleteV1({ id: message.id }).subscribe({
      next: () => {
        this.busy.set(false);
        this.deleteOpen.set(false);
        this.rows.update((rows) => rows.filter((m) => m.id !== message.id));
        this.pagination.update((p) => (p ? { ...p, total: Math.max(0, (p.total ?? 1) - 1) } : p));
        this.unreadMessages.refresh();
        this.toastr.showInfo('Message deleted');
        this.closeDetail();
      },
      error: (failure: unknown) => { this.busy.set(false); this.actionError.set(ApiError.from(failure).message); },
    });
  }

  protected copy(text: string, what: string) {
    this.utility.copyToClipboard(text, `${what} copied`);
  }
}
