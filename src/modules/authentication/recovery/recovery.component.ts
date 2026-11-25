import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminSignInService, RecoverySignInEntity } from '../../../sdk/ona-api';
import { SignInFlowService } from '../../../shared/services/authentication/sign-in-flow.service';
import { unwrap } from '../../../utils/api';
import { ApiError } from '../../../utils/types/models/api.model';

/** A recovery code (XXXXX-XXXXX) when the phone is lost. Each one works once. */
@Component({
  selector: 'ona-recovery',
  standalone: false,
  templateUrl: './recovery.component.html',
  styleUrl: './recovery.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecoveryComponent {
  private readonly signInFlow = inject(SignInFlowService);
  private readonly adminSignInApi = inject(AdminSignInService);

  protected readonly code = new FormControl('', { nonNullable: true });
  protected readonly form = new FormGroup({ code: this.code });
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected submit() {
    if (this.busy()) return;
    const letters = this.code.value.replace(/[^A-Z0-9]/gi, '').toUpperCase();

    if (letters.length !== 10) {
      this.error.set('Recovery codes are 10 letters and numbers, like ABCDE-12345.');
      return;
    }

    this.error.set('');
    this.busy.set(true);
    const recoveryCode = `${letters.slice(0, 5)}-${letters.slice(5)}`;
    this.adminSignInApi.adminSignInControllerRecoverV1({ body: { challengeToken: this.signInFlow.token(), recoveryCode } })
      .pipe(unwrap<RecoverySignInEntity>(), finalize(() => this.busy.set(false))).subscribe({
      next: (result) => this.signInFlow.complete(result, `Recovery code used. ${result.recoveryCodesLeft} left: get new ones under Security.`),
      error: (failure: unknown) => {
        const error = ApiError.from(failure);
        this.code.reset('');
        if (!this.signInFlow.handleEnded(error)) this.error.set(error.message);
      },
    });
  }
}
