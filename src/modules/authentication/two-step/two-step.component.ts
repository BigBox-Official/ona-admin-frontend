import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminSessionTokensEntity, AdminSignInService } from '../../../sdk/ona-api';
import { SignInFlowService } from '../../../shared/services/authentication/sign-in-flow.service';
import { unwrap } from '../../../utils/api';
import { ApiError } from '../../../utils/types/models/api.model';

/** The 6-digit code from the authenticator app. It submits itself on the sixth digit. */
@Component({
  selector: 'ona-two-step',
  standalone: false,
  templateUrl: './two-step.component.html',
  styleUrl: './two-step.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TwoStepComponent {
  private readonly signInFlow = inject(SignInFlowService);
  private readonly router = inject(Router);
  private readonly adminSignInApi = inject(AdminSignInService);

  protected readonly code = new FormControl('', { nonNullable: true });
  protected readonly form = new FormGroup({ code: this.code });
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected back() {
    this.signInFlow.reset();
    this.router.navigateByUrl('/auth');
  }

  protected submit() {
    if (this.busy()) return;
    const code = this.code.value;
    if (code.length < 6) { this.error.set('Enter all 6 digits.'); return; }

    this.error.set('');
    this.busy.set(true);
    this.adminSignInApi.adminSignInControllerVerifyV1({ body: { challengeToken: this.signInFlow.token(), code } })
      .pipe(unwrap<AdminSessionTokensEntity>(), finalize(() => this.busy.set(false))).subscribe({
      next: (tokens) => this.signInFlow.complete(tokens),
      error: (failure: unknown) => {
        const error = ApiError.from(failure);
        this.code.reset('');
        if (!this.signInFlow.handleEnded(error)) this.error.set(error.message);
      },
    });
  }
}
