import { ChangeDetectionStrategy, Component, effect, inject, untracked } from '@angular/core';
import { Toastr, ToastrService } from '../../services/toast/toastr.service';
import { IconifyComponent } from '../iconography/iconify/iconify.component';

const DEFAULT_TIMEOUT_MS = 6000;

@Component({
  selector: 'app-toastr',
  imports: [IconifyComponent],
  templateUrl: './toastr.component.html',
  styleUrl: './toastr.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastrComponent {
  protected readonly toastr = inject(ToastrService);
  private readonly timers = new Map<Toastr, ReturnType<typeof setTimeout>>();

  constructor() {
    // Each new toast closes itself after a few seconds, unless it asks to stay (a warning that needs reading).
    effect(() => {
      const toasts = this.toastr.toasts();
      untracked(() => {
        for (const toast of toasts) {
          if (toast.disableTimeout || this.timers.has(toast)) continue;
          this.timers.set(toast, setTimeout(() => this.close(toast), toast.timeoutMs ?? DEFAULT_TIMEOUT_MS));
        }
      });
    });
  }

  protected close(toast: Toastr) {
    clearTimeout(this.timers.get(toast));
    this.timers.delete(toast);
    this.toastr.remove(toast);
  }

  protected act(toast: Toastr) {
    toast.action?.run();
    this.close(toast);
  }
}
