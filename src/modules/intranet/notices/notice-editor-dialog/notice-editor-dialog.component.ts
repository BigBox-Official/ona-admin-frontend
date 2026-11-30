import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminNoticeEntity, AdminService, CreateNoticeDto, Platform, UpdateNoticeDto } from '../../../../sdk/ona-api';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../../utils/api';
import { fromLagosInput, isVersion, kindOf, lagosWhen, NOTICE_KINDS, NOTICE_SCREENS, toLagosInput } from '../../../../utils/notices';
import { ApiError } from '../../../../utils/types/models/api.model';

type SaveAs = 'on' | 'off' | 'keep';

/**
 * New notice and Edit notice (DESIGN §19.23): the form on the left and a live Phone / Web preview on the right. The preview is
 * the couple app's banner drawn with the couple app's colours (light only), never the admin theme, so it looks the same in the
 * admin's dark mode. Times are typed in Lagos time and sent as UTC. Mistakes are named in the prototype's words; anything the
 * API refuses comes back in its own.
 */
@Component({
  selector: 'ona-notice-editor-dialog',
  standalone: false,
  templateUrl: './notice-editor-dialog.component.html',
  styleUrl: './notice-editor-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoticeEditorDialogComponent {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  readonly visible = model(false);
  /** The notice being edited; null for a new one. */
  readonly notice = input<AdminNoticeEntity | null>(null);
  readonly saved = output<{ notice: AdminNoticeEntity; isNew: boolean }>();

  protected readonly kinds = NOTICE_KINDS;
  protected readonly screens = NOTICE_SCREENS;
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly previewOn = signal<'phone' | 'web'>('phone');

  protected readonly form = new FormGroup({
    kind: new FormControl<AdminNoticeEntity['kind']>('info', { nonNullable: true }),
    title: new FormControl('', { nonNullable: true }),
    body: new FormControl('', { nonNullable: true }),
    linkLabel: new FormControl('', { nonNullable: true }),
    linkTo: new FormControl('keepsake', { nonNullable: true }),
    url: new FormControl('', { nonNullable: true }),
    ios: new FormControl(true, { nonNullable: true }),
    android: new FormControl(true, { nonNullable: true }),
    web: new FormControl(true, { nonNullable: true }),
    beforeSignIn: new FormControl(false, { nonNullable: true }),
    below: new FormControl('', { nonNullable: true }),
    dismiss: new FormControl<AdminNoticeEntity['dismiss']>('forever', { nonNullable: true }),
    snoozeN: new FormControl<number | string>(1, { nonNullable: true }),
    snoozeUnit: new FormControl<'hours' | 'days'>('days', { nonNullable: true }),
    from: new FormControl('', { nonNullable: true }),
    to: new FormControl('', { nonNullable: true }),
    showAgain: new FormControl(false, { nonNullable: true }),
  });
  protected readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly editing = computed(() => this.notice() !== null);
  protected readonly isLive = computed(() => this.notice()?.status === 'live');
  protected readonly kindHint = computed(() => kindOf(this.value().kind ?? 'info'));
  protected readonly urlShown = computed(() => this.value().linkTo === 'url');
  protected readonly canShowAgain = computed(() => this.editing() && this.value().dismiss !== 'never');
  protected readonly titleCount = computed(() => this.value().title?.length ?? 0);
  protected readonly bodyCount = computed(() => this.value().body?.length ?? 0);

  /** What the preview draws, from what's typed so far. */
  protected readonly preview = computed(() => {
    const v = this.value();
    const kind = kindOf(v.kind ?? 'info');
    return {
      kind: kind.key, eyebrow: kind.label, glyph: kind.key === 'good' ? '✦' : kind.key === 'info' ? 'i' : '!',
      title: v.title?.trim() || 'Your title', body: v.body?.trim() || 'Your message shows here.', link: v.linkLabel?.trim() ?? '',
      closable: v.dismiss !== 'never',
    };
  });
  protected readonly previewNote = computed(() => {
    const v = this.value();
    if (v.kind !== 'important') return 'Shown at the top of Home, the other tabs and the signed-out screens.';
    return 'Important opens as a sheet the first time it’s seen' + (v.dismiss === 'never' ? ', then stays as a banner that can’t be closed.' : ', then follows the dismissing rule.');
  });

  constructor() {
    // Each time it opens, start from the notice (or from a new one).
    effect(() => {
      if (!this.visible()) return;
      untracked(() => {
        const n = this.notice();
        const days = n?.snoozeHours && n.snoozeHours % 24 === 0;
        const link = n?.linkTo ?? '';
        this.error.set('');
        this.form.reset({
          kind: n?.kind ?? 'info', title: n?.title ?? '', body: n?.body ?? '',
          linkLabel: n?.linkLabel ?? '', linkTo: link.startsWith('app:') ? link.slice(4) : link ? 'url' : 'keepsake', url: link.startsWith('http') ? link : '',
          ios: n ? n.platforms.includes(Platform.IOS) : true, android: n ? n.platforms.includes(Platform.ANDROID) : true, web: n ? n.platforms.includes(Platform.WEB) : true,
          beforeSignIn: n?.beforeSignIn ?? false, below: n?.belowVersion ?? '',
          dismiss: n?.dismiss ?? 'forever', snoozeN: n?.snoozeHours ? (days ? n.snoozeHours / 24 : n.snoozeHours) : 1, snoozeUnit: days || !n?.snoozeHours ? 'days' : 'hours',
          from: toLagosInput(n?.startsAt), to: toLagosInput(n?.endsAt), showAgain: false,
        });
      });
    });
  }

  protected save(as: SaveAs) {
    if (this.busy()) return;
    const v = this.form.getRawValue();
    const text = (value: unknown) => String(value ?? '').trim();
    const existing = this.notice();

    const platforms = ([[v.ios, Platform.IOS], [v.android, Platform.ANDROID], [v.web, Platform.WEB]] as [boolean, Platform][]).filter(([on]) => on).map(([, p]) => p);
    const linkLabel = text(v.linkLabel);
    const linkTo = v.linkTo === 'url' ? text(v.url) : `app:${v.linkTo}`;
    const below = text(v.below);
    const startsAt = fromLagosInput(v.from);
    const endsAt = fromLagosInput(v.to);
    const snoozeHours = Math.round(Number(v.snoozeN) * (v.snoozeUnit === 'days' ? 24 : 1));

    if (!text(v.title)) return this.fail('Add a title.');
    if (!text(v.body)) return this.fail('Add a message.');
    if (!platforms.length) return this.fail('Choose at least one app for it to show in.');
    if (linkLabel && v.linkTo === 'url' && !text(v.url)) return this.fail('Add the web address, starting with https://');
    if (linkLabel && v.linkTo === 'url' && !/^https:\/\/\S+\.\S+/.test(text(v.url))) return this.fail('The web address must start with https://');
    if (below && !isVersion(below)) return this.fail('Write the version like 1.4.0.');
    if (below && !v.ios && !v.android) return this.fail('“Only app versions below” is for the phone apps. Choose iPhone or Android, or clear it.');
    if (v.dismiss === 'snooze' && !(snoozeHours >= 1 && snoozeHours <= 2160)) return this.fail('Comes back after must be between 1 hour and 90 days.');
    if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) return this.fail('Stop showing at must be after Show from.');
    if (endsAt && Date.parse(endsAt) <= Date.now() && v.to !== toLagosInput(existing?.endsAt)) return this.fail('Stop showing at is in the past.');

    this.error.set('');
    this.busy.set(true);

    let request;
    if (existing) {
      // Times go only when they changed (the boxes show whole minutes, so compare as typed): an ended notice's old end time is fine to leave alone while its words are fixed.
      const body: UpdateNoticeDto = {
        kind: v.kind, title: text(v.title), body: text(v.body), platforms, beforeSignIn: v.beforeSignIn, dismiss: v.dismiss,
        linkLabel: linkLabel ? linkLabel : null, linkTo: linkLabel ? linkTo : null,
        belowVersion: below || null, snoozeHours: v.dismiss === 'snooze' ? snoozeHours : null,
        ...(v.from !== toLagosInput(existing.startsAt) && startsAt ? { startsAt } : {}),
        ...(v.to !== toLagosInput(existing.endsAt) ? { endsAt } : {}),
        ...(v.showAgain && v.dismiss !== 'never' ? { showAgain: true } : {}),
      };
      request = this.adminApi.adminNoticesControllerUpdateV1({ id: existing.id, body });
    } else {
      const body: CreateNoticeDto = {
        kind: v.kind, title: text(v.title), body: text(v.body), platforms, beforeSignIn: v.beforeSignIn, dismiss: v.dismiss, active: as === 'on',
        ...(linkLabel ? { linkLabel, linkTo } : {}),
        ...(below ? { belowVersion: below } : {}),
        ...(v.dismiss === 'snooze' ? { snoozeHours } : {}),
        ...(startsAt ? { startsAt } : {}),
        ...(endsAt ? { endsAt } : {}),
      };
      request = this.adminApi.adminNoticesControllerCreateV1({ body });
    }

    request.pipe(unwrap<AdminNoticeEntity>(), finalize(() => this.busy.set(false))).subscribe({
      next: (notice) => {
        this.visible.set(false);
        this.saved.emit({ notice, isNew: !existing });
        if (existing) this.toastr.showSuccess(v.showAgain && v.dismiss !== 'never' ? 'Saved. People who dismissed it will see it again.' : 'Notice saved');
        else if (as !== 'on') this.toastr.showSuccess('Notice saved, and off');
        else this.toastr.showSuccess(notice.status === 'scheduled' ? `Scheduled for ${lagosWhen(notice.startsAt)}` : 'Notice is live. Apps pick it up within a few minutes.');
      },
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  private fail(message: string) {
    this.error.set(message);
  }
}
