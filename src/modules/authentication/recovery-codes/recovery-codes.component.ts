import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { SignInFlowService } from '../../../shared/services/authentication/sign-in-flow.service';
import { UtilityService } from '../../../shared/services/utility/utility.service';

/**
 * Step 3 of 3: the 10 recovery codes, shown only now. The session doesn't start until the admin says they're saved,
 * so nothing else in the portal works first. Never logged; gone from memory once this page is left.
 */
@Component({
  selector: 'ona-recovery-codes',
  standalone: false,
  templateUrl: './recovery-codes.component.html',
  styleUrl: './recovery-codes.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecoveryCodesComponent {
  private readonly signInFlow = inject(SignInFlowService);
  private readonly utility = inject(UtilityService);

  protected readonly codes = computed(() => this.signInFlow.pending()?.recoveryCodes ?? []);
  protected readonly saved = signal(false);

  protected copyAll() {
    this.utility.copyToClipboard(this.codes().join('\n'), 'Recovery codes copied');
  }

  protected download() {
    const text = `Ona Admin recovery codes\nEach one works once. Keep them somewhere safe and offline.\n\n${this.codes().join('\n')}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ona-admin-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  protected finish() {
    if (this.saved()) this.signInFlow.finishSetup();
  }
}
