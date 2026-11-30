import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminAppVersionEntity, AdminService } from '../../../../sdk/ona-api';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../../utils/api';
import { compareVersions, isVersion } from '../../../../utils/notices';
import { ApiError } from '../../../../utils/types/models/api.model';

const NAMES: Record<AdminAppVersionEntity['platform'], { name: string; store: string }> = {
  ios: { name: 'iPhone', store: 'App Store' },
  android: { name: 'Android', store: 'Google Play' },
};

/**
 * Change Latest, Required and What's new for one phone app (DESIGN §19.23). The guardrails are the prototype's: versions
 * written x.y.z, Required never newer than Latest, a "What people see" summary as you type, a tick before Required is raised
 * ("a release still rolling out leaves some people with nothing to install"), and a warning when Latest goes down.
 */
@Component({
  selector: 'ona-version-dialog',
  standalone: false,
  templateUrl: './version-dialog.component.html',
  styleUrl: './version-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VersionDialogComponent {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  readonly visible = model(false);
  readonly version = input<AdminAppVersionEntity | null>(null);
  readonly saved = output<AdminAppVersionEntity>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    latest: new FormControl('', { nonNullable: true }),
    required: new FormControl('', { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true }),
    ok: new FormControl(false, { nonNullable: true }),
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly names = computed(() => NAMES[this.version()?.platform ?? 'ios']);
  protected readonly latest = computed(() => (this.value().latest ?? '').trim());
  protected readonly required = computed(() => (this.value().required ?? '').trim());
  protected readonly validVersions = computed(() => isVersion(this.latest()) && isVersion(this.required()));
  protected readonly requiredTooNew = computed(() => this.validVersions() && compareVersions(this.required(), this.latest()) > 0);
  /** Raising Required blocks more people: it needs the tick. Nothing set yet counts as 0.0.0. */
  protected readonly raised = computed(() => this.validVersions() && !this.requiredTooNew() && compareVersions(this.required(), this.version()?.required ?? '0.0.0') > 0);
  protected readonly loweredLatest = computed(() => this.validVersions() && !!this.version()?.latest && compareVersions(this.latest(), this.version()!.latest!) < 0);
  protected readonly gap = computed(() => this.validVersions() && compareVersions(this.required(), this.latest()) < 0);
  protected readonly canSave = computed(() => this.validVersions() && !this.requiredTooNew() && (!this.raised() || !!this.value().ok));

  constructor() {
    // Each time it opens, start from what's set now.
    effect(() => {
      if (!this.visible()) return;
      untracked(() => {
        const v = this.version();
        this.error.set('');
        this.form.reset({ latest: v?.latest ?? '', required: v?.required ?? '', notes: (v?.notes ?? []).join('\n'), ok: false });
      });
    });
  }

  protected submit() {
    const v = this.version();
    if (!v || this.busy() || !this.canSave()) return;
    const notes = (this.value().notes ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
    if (notes.length > 5) return this.error.set('Keep What’s new to 5 points.');
    if (notes.some((line) => line.length > 80)) return this.error.set('Keep each point under 80 characters.');

    this.error.set('');
    this.busy.set(true);
    this.adminApi.adminAppVersionsControllerSetV1({ platform: v.platform, body: { latest: this.latest(), required: this.required(), notes } })
      .pipe(unwrap<AdminAppVersionEntity>(), finalize(() => this.busy.set(false))).subscribe({
        next: (updated) => {
          this.visible.set(false);
          this.saved.emit(updated);
          this.toastr.showSuccess(this.raised() ? `${this.names().name} versions below ${this.required()} are now blocked` : `${this.names().name} versions saved`);
        },
        error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
      });
  }
}
