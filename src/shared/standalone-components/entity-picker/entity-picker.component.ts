import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, map, Observable, of, switchMap, tap } from 'rxjs';
import { AdminService, AdminUserEntity, AdminWeddingEntity } from '../../../sdk/ona-api';
import { unwrapPage } from '../../../utils/api';
import { accountName } from '../../../utils/format';
import { IconifyComponent } from '../iconography/iconify/iconify.component';

export interface Picked { id: string; label: string; }

interface Option extends Picked { detail: string; }

/**
 * Picks one account or one wedding by searching (the API filters by id and has no pick-lists). Shows the choice as a chip
 * with a clear button. The parent owns the value (`value` in, `picked` out), so it can live in the address.
 */
@Component({
  selector: 'ona-entity-picker',
  imports: [ReactiveFormsModule, IconifyComponent],
  templateUrl: './entity-picker.component.html',
  styleUrl: './entity-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:click)': 'onDocumentClick($event)' },
})
export class EntityPickerComponent {
  private readonly adminApi = inject(AdminService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly kind = input.required<'account' | 'wedding'>();
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly value = input<Picked | null>(null);
  readonly picked = output<Picked | null>();

  protected readonly term = new FormControl('', { nonNullable: true });
  protected readonly options = signal<Option[]>([]);
  protected readonly open = signal(false);
  protected readonly searching = signal(false);
  protected readonly active = signal(0);
  private readonly box = viewChild<ElementRef<HTMLInputElement>>('box');
  protected readonly listId = `picker-${Math.random().toString(36).slice(2, 8)}`;

  constructor() {
    this.term.valueChanges.pipe(
      map((text) => text.trim()),
      distinctUntilChanged(),
      tap((text) => { this.searching.set(text.length >= 2); if (text.length < 2) this.options.set([]); }),
      debounceTime(350),
      switchMap((text) => text.length < 2 ? of<Option[]>([]) : this.search(text).pipe(catchError(() => of<Option[]>([])))),
      takeUntilDestroyed(inject(DestroyRef)),
    ).subscribe((options) => { this.options.set(options); this.searching.set(false); this.active.set(0); });
  }

  private search(text: string): Observable<Option[]> {
    if (this.kind() === 'account') {
      return this.adminApi.adminUsersControllerListV1({ search: text, limit: 6 }).pipe(unwrapPage<AdminUserEntity>(),
        map((page) => page.items.map((u) => ({ id: u.id, label: accountName(u), detail: u.email ?? u.phone ?? '' }))));
    }
    return this.adminApi.adminWeddingsControllerListV1({ search: text, limit: 6 }).pipe(unwrapPage<AdminWeddingEntity>(),
      map((page) => page.items.map((w) => ({ id: w.id, label: `${w.nameA} & ${w.nameB}`, detail: `ona.app/${w.slug}` }))));
  }

  protected pick(option: Option) {
    this.picked.emit({ id: option.id, label: option.label });
    this.term.setValue('', { emitEvent: false });
    this.options.set([]);
    this.open.set(false);
  }

  protected clear() {
    this.picked.emit(null);
    setTimeout(() => this.box()?.nativeElement.focus());
  }

  protected onKeydown(event: KeyboardEvent) {
    const count = this.options().length;
    if (event.key === 'ArrowDown' && count) { event.preventDefault(); this.open.set(true); this.active.update((i) => Math.min(count - 1, i + 1)); }
    else if (event.key === 'ArrowUp' && count) { event.preventDefault(); this.active.update((i) => Math.max(0, i - 1)); }
    else if (event.key === 'Enter' && this.open() && this.options()[this.active()]) { event.preventDefault(); this.pick(this.options()[this.active()]); }
    else if (event.key === 'Escape') { this.open.set(false); }
  }

  protected onDocumentClick(event: MouseEvent) {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
