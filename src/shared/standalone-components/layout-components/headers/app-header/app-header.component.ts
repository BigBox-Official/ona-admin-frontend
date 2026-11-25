import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { AdminService, AdminUserEntity, AdminWeddingEntity } from '../../../../../sdk/ona-api';
import { unwrapPage } from '../../../../../utils/api';
import { ApiError } from '../../../../../utils/types/models/api.model';
import { IconifyComponent } from '../../../iconography/iconify/iconify.component';

const MIN_LENGTH = 2;
const PER_GROUP = 5;

interface SearchResults { accounts: AdminUserEntity[]; weddings: AdminWeddingEntity[]; }
const STATUS: Record<string, string> = {
  active: 'Active', suspended: 'Suspended', deleted: 'Deleted', purged: 'Purged', offline: 'Offline',
};

interface Hit { kind: 'account' | 'wedding'; id: string; path: string[]; title: string; detail: string; status: string; badge: string; }

/**
 * The top bar: global search and the environment pill. One box runs the accounts and weddings searches together
 * (debounced, a few of each), results are grouped, arrow keys and Enter pick one, `/` focuses the box.
 * The API reads phone numbers however they're typed. Search terms aren't kept anywhere.
 */
@Component({
  selector: 'ona-app-header',
  imports: [IconifyComponent, RouterLink],
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKeydown($event)', '(document:click)': 'onDocumentClick($event)' },
})
export class AppHeaderComponent {
  private readonly adminApi = inject(AdminService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** "Staging", "Local": which API this portal talks to. Hidden in production. */
  protected readonly envLabel = environment.envLabel;
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('search');

  protected readonly term = signal('');
  protected readonly open = signal(false);
  protected readonly searching = signal(false);
  protected readonly failure = signal('');
  protected readonly results = signal<SearchResults | null>(null);
  protected readonly active = signal(0);

  protected readonly accounts = computed<Hit[]>(() => (this.results()?.accounts ?? []).map((user) => ({
    kind: 'account', id: user.id, path: ['/accounts', user.id],
    title: user.name || 'No name yet', detail: user.email || user.phone || '', status: user.status,
    badge: initials(user.name || user.email || ''),
  })));

  protected readonly weddings = computed<Hit[]>(() => (this.results()?.weddings ?? []).map((wedding) => ({
    kind: 'wedding', id: wedding.id, path: ['/weddings', wedding.id],
    title: `${wedding.nameA} & ${wedding.nameB}`, detail: `ona.app/${wedding.slug}`, status: wedding.status,
    badge: `${wedding.nameA[0] ?? ''}&${wedding.nameB[0] ?? ''}`,
  })));

  protected readonly hits = computed(() => [...this.accounts(), ...this.weddings()]);
  protected readonly showPanel = computed(() => this.open() && this.term().trim().length >= MIN_LENGTH);
  protected readonly statusLabel = (status: string) => STATUS[status] ?? status;

  constructor() {
    toObservable(this.term).pipe(
      map((term) => term.trim()),
      distinctUntilChanged(),
      tap((term) => {
        this.failure.set('');
        this.searching.set(term.length >= MIN_LENGTH);
        if (term.length < MIN_LENGTH) this.results.set(null);
      }),
      debounceTime(350),
      switchMap((term) => term.length < MIN_LENGTH ? of(null) : this.search(term).pipe(
        catchError((error: unknown) => {
          this.failure.set(ApiError.from(error).message);
          return of(null);
        }),
      )),
      takeUntilDestroyed(inject(DestroyRef)),
    ).subscribe((results) => {
      this.results.set(results);
      this.searching.set(false);
      this.active.set(0);
    });
  }

  /** The accounts and weddings searches, together. */
  private search(term: string) {
    return forkJoin({
      accounts: this.adminApi.adminUsersControllerListV1({ search: term, limit: PER_GROUP }).pipe(unwrapPage<AdminUserEntity>(), map((page) => page.items)),
      weddings: this.adminApi.adminWeddingsControllerListV1({ search: term, limit: PER_GROUP }).pipe(unwrapPage<AdminWeddingEntity>(), map((page) => page.items)),
    });
  }

  protected onInput(value: string) {
    this.term.set(value);
    this.open.set(true);
  }

  protected onSearchKeydown(event: KeyboardEvent) {
    const count = this.hits().length;
    if (event.key === 'ArrowDown' && count) {
      event.preventDefault();
      this.open.set(true);
      this.active.update((i) => Math.min(count - 1, i + 1));
    } else if (event.key === 'ArrowUp' && count) {
      event.preventDefault();
      this.active.update((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter' && this.showPanel() && this.hits()[this.active()]) {
      event.preventDefault();
      this.pick(this.hits()[this.active()]);
    } else if (event.key === 'Escape') {
      this.clear();
      this.searchInput().nativeElement.blur();
    }
  }

  protected pick(hit: Hit) {
    this.router.navigate(hit.path);
    this.clear();
  }

  protected clear() {
    this.term.set('');
    this.open.set(false);
    this.searchInput().nativeElement.value = '';
  }

  /** `/` jumps to the search box, unless you're already typing somewhere. */
  protected onKeydown(event: KeyboardEvent) {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    this.searchInput().nativeElement.focus();
  }

  protected onDocumentClick(event: MouseEvent) {
    if (!(event.target as HTMLElement).closest('.gsearch')) this.open.set(false);
  }
}

function initials(text: string): string {
  const words = text.split(/[\s@.]+/).filter(Boolean);
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase();
}
