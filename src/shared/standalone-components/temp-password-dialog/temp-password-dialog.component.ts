import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { UtilityService } from '../../services/utility/utility.service';
import { DialogComponent } from '../dialog/dialog.component';
import { IconifyComponent } from '../iconography/iconify/iconify.component';

/**
 * A temporary password, shown once, in this dialog, and gone when it closes (the parent clears `password` when
 * `visible` turns false). Copy and only Done: the password already exists, so there's nothing to cancel.
 * Never logged, never stored.
 */
@Component({
  selector: 'ona-temp-password-dialog',
  imports: [DialogComponent, IconifyComponent],
  templateUrl: './temp-password-dialog.component.html',
  styleUrl: './temp-password-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TempPasswordDialogComponent {
  private readonly utility = inject(UtilityService);

  readonly visible = model(false);
  /** Who it's for: "Kemi Oduya". */
  readonly name = input.required<string>();
  /** What they sign in with: their email, or phone number. */
  readonly signInWith = input('');
  readonly password = input<string | null>(null);

  protected readonly firstName = computed(() => this.name().split(' ')[0]);

  protected copy() {
    const password = this.password();
    if (password) this.utility.copyToClipboard(password, 'Temporary password copied');
  }
}
