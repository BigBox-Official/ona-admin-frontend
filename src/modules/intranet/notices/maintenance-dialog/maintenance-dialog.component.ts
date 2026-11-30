import { ChangeDetectionStrategy, Component, effect, inject, model, signal, untracked } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { MaintenanceService } from '../../../../shared/services/maintenance/maintenance.service';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { ApiError } from '../../../../utils/types/models/api.model';

const DEFAULT_MESSAGE = 'We’re upgrading Ona to make it faster. Thanks for your patience.';

/** Turn maintenance mode on: the message people read (160 characters) and an optional "Back by about". */
@Component({
  selector: 'ona-maintenance-dialog',
  standalone: false,
  templateUrl: './maintenance-dialog.component.html',
  styleUrl: './maintenance-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MaintenanceDialogComponent {
  private readonly maintenance = inject(MaintenanceService);
  private readonly toastr = inject(ToastrService);

  readonly visible = model(false);

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    message: new FormControl(DEFAULT_MESSAGE, { nonNullable: true }),
    until: new FormControl('', { nonNullable: true }),
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly ready = () => !!this.value().message?.trim();

  protected readonly effects = [
    'The couple app and the web app show “We’ll be back shortly” with your message, and check again every 30 seconds.',
    'The API answers **503 MAINTENANCE** to the apps and the web app. Ona Admin keeps working.',
    'Guest invitations stay open. Replies can’t be sent: guests see “Replies are paused for a few minutes. Try again shortly.”',
  ];

  constructor() {
    // Each time it opens, start from the last message (or the plain default).
    effect(() => {
      if (!this.visible()) return;
      untracked(() => {
        this.error.set('');
        this.form.reset({ message: this.maintenance.state()?.message || DEFAULT_MESSAGE, until: this.maintenance.state()?.until ?? '' });
      });
    });
  }

  protected submit() {
    if (this.busy() || !this.ready()) return;
    const { message, until } = this.form.getRawValue();
    this.error.set('');
    this.busy.set(true);
    this.maintenance.set({ on: true, message: message.trim(), ...(until.trim() ? { until: until.trim() } : {}) }).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.visible.set(false);
        this.toastr.showSuccess('Maintenance mode is on');
      },
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }
}
