import { ChangeDetectionStrategy, Component, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminMusicTrackEntity, AdminService, CreateMusicTrackDto, UpdateMusicTrackDto } from '../../../../sdk/ona-api';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { ApiError } from '../../../../utils/types/models/api.model';

const LINKS = [
  { control: 'sampleUrl', label: 'sample' },
  { control: 'opusUrl', label: 'Opus' },
  { control: 'aacUrl', label: 'AAC' },
] as const;

/**
 * Add a track or edit one: title, version, length, order, licence and three `https://` links (sample, Opus, AAC).
 * There are no uploads; the files are already on the CDN. Mistakes are named in the prototype's words; anything the
 * API refuses comes back in its own.
 */
@Component({
  selector: 'ona-track-form-dialog',
  standalone: false,
  templateUrl: './track-form-dialog.component.html',
  styleUrl: './track-form-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrackFormDialogComponent {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  readonly visible = model(false);
  /** The track being edited; null to add a new one. */
  readonly track = input<AdminMusicTrackEntity | null>(null);
  /** The next free place in the picker, for a new track ("order" is shown from 1). */
  readonly nextPosition = input(0);
  readonly saved = output<void>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true }),
    version: new FormControl('', { nonNullable: true }),
    durationSec: new FormControl('', { nonNullable: true }),
    order: new FormControl('', { nonNullable: true }),
    license: new FormControl('', { nonNullable: true }),
    sampleUrl: new FormControl('', { nonNullable: true }),
    opusUrl: new FormControl('', { nonNullable: true }),
    aacUrl: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    // Each time it opens, start from the track (or from empty).
    effect(() => {
      if (!this.visible()) return;
      untracked(() => {
        const t = this.track();
        this.error.set('');
        this.form.reset({
          title: t?.title ?? '', version: t?.version ?? '', durationSec: t ? String(t.durationSec) : '',
          order: String((t ? t.position : this.nextPosition()) + 1), license: t?.license ?? '',
          sampleUrl: t?.sampleUrl ?? '', opusUrl: t?.opusUrl ?? '', aacUrl: t?.aacUrl ?? '',
        });
      });
    });
  }

  protected submit() {
    if (this.busy()) return;
    const v = this.form.getRawValue();
    // Number boxes hand back numbers, text boxes strings: read both as trimmed text.
    const text = (value: unknown) => String(value ?? '').trim();
    const seconds = Number(text(v.durationSec));

    if (!text(v.title)) return this.error.set('Add a title.');
    if (!(seconds > 0)) return this.error.set('Add the length in seconds.');
    if (!text(v.license)) return this.error.set('Add the licence, so we know we can use it.');
    for (const link of LINKS) {
      if (!/^https:\/\//.test(text(v[link.control]))) return this.error.set(`The ${link.label} link must start with https://.`);
    }

    const position = Math.max(0, Math.round(Number(text(v.order)) || 1) - 1);
    const fields: CreateMusicTrackDto = {
      title: text(v.title), version: text(v.version) || null, durationSec: Math.round(seconds), license: text(v.license), position,
      sampleUrl: text(v.sampleUrl), opusUrl: text(v.opusUrl), aacUrl: text(v.aacUrl),
    };

    const existing = this.track();
    const request = existing
      ? this.adminApi.adminMusicControllerUpdateV1({ id: existing.id, body: fields satisfies UpdateMusicTrackDto })
      : this.adminApi.adminMusicControllerCreateV1({ body: fields });

    this.error.set('');
    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.visible.set(false);
        this.toastr.showSuccess(existing ? 'Track saved' : 'Track added. It’s in the picker now.');
        this.saved.emit();
      },
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }
}
