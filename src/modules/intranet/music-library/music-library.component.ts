import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AdminMusicTrackEntity, AdminService } from '../../../sdk/ona-api';
import { ToastrService } from '../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../utils/api';
import { ApiError } from '../../../utils/types/models/api.model';

/**
 * The music library: every track, hidden ones included. The In the picker switch hides a track from couples (with Undo);
 * invitations that already use it keep it. Delete only works for a track nothing uses, and says so when it can't. There are
 * no uploads: tracks are transcoded and put on the CDN first, then added here with their links.
 */
@Component({
  selector: 'ona-music-library',
  standalone: false,
  templateUrl: './music-library.component.html',
  styleUrl: './music-library.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MusicLibraryComponent implements OnInit, OnDestroy {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  protected readonly tracks = signal<AdminMusicTrackEntity[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly sorted = computed(() => [...this.tracks()].sort((a, b) => a.position - b.position));
  protected readonly on = computed(() => this.tracks().filter((t) => t.active).length);
  protected readonly off = computed(() => this.tracks().length - this.on());
  protected readonly nextPosition = computed(() => this.tracks().reduce((max, t) => Math.max(max, t.position + 1), 0));

  // The add / edit dialog and the delete confirmation
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<AdminMusicTrackEntity | null>(null);
  protected readonly deleteOpen = signal(false);
  protected readonly deleting = signal<AdminMusicTrackEntity | null>(null);
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');

  /** One sample at a time. */
  protected readonly playing = signal<string | null>(null);
  private audio: HTMLAudioElement | null = null;

  protected readonly length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  ngOnInit() {
    this.load();
  }

  ngOnDestroy() {
    this.stop();
  }

  protected load() {
    this.error.set('');
    this.adminApi.adminMusicControllerListV1().pipe(unwrap<AdminMusicTrackEntity[]>(), finalize(() => this.loading.set(false))).subscribe({
      next: (tracks) => this.tracks.set(tracks),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  // ---- The picker switch, with Undo ----
  protected toggle(track: AdminMusicTrackEntity) {
    this.setActive(track, !track.active, true);
  }

  private setActive(track: AdminMusicTrackEntity, active: boolean, withUndo: boolean) {
    this.patch(track.id, { active });   // shows the change at once
    this.adminApi.adminMusicControllerUpdateV1({ id: track.id, body: { active } }).subscribe({
      next: () => {
        const keep = track.invitationCount ? `. ${track.invitationCount} invitation${track.invitationCount === 1 ? '' : 's'} keep${track.invitationCount === 1 ? 's' : ''} it.` : '';
        const message = active ? `${track.title} is back in the picker` : `${track.title} is hidden from the picker${keep}`;
        if (withUndo) this.toastr.showUndo(message, () => this.setActive(track, !active, false));
        else this.toastr.showInfo(message);
      },
      error: (failure: unknown) => {
        this.patch(track.id, { active: !active });   // it didn't happen
        this.toastr.showDanger(ApiError.from(failure).message);
      },
    });
  }

  private patch(id: string, change: Partial<AdminMusicTrackEntity>) {
    this.tracks.update((tracks) => tracks.map((t) => (t.id === id ? { ...t, ...change } : t)));
  }

  // ---- Add, edit, delete ----
  protected add() {
    this.editing.set(null);
    this.formOpen.set(true);
  }

  protected edit(track: AdminMusicTrackEntity) {
    this.editing.set(track);
    this.formOpen.set(true);
  }

  protected askDelete(track: AdminMusicTrackEntity) {
    this.deleting.set(track);
    this.actionError.set('');
    this.deleteOpen.set(true);
  }

  protected confirmDelete() {
    const track = this.deleting();
    if (!track) return;
    this.busy.set(true);
    this.actionError.set('');
    this.adminApi.adminMusicControllerDeleteV1({ id: track.id }).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.deleteOpen.set(false);
        this.toastr.showSuccess('Track deleted');
        this.load();
      },
      error: (failure: unknown) => this.actionError.set(ApiError.from(failure).message),
    });
  }

  // ---- Samples ----
  protected play(track: AdminMusicTrackEntity) {
    if (this.playing() === track.id) { this.stop(); return; }
    this.stop();
    const audio = new Audio(track.sampleUrl);
    audio.addEventListener('ended', () => this.playing.set(null));
    audio.addEventListener('error', () => { this.playing.set(null); this.toastr.showDanger(`Couldn’t play the sample of ${track.title}. Check its link.`); });
    this.audio = audio;
    this.playing.set(track.id);
    audio.play().catch(() => this.playing.set(null));
  }

  private stop() {
    this.audio?.pause();
    this.audio = null;
    this.playing.set(null);
  }
}
