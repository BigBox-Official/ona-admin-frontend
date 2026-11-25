import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminSignInService, SignInChallengeEntity } from '../../../sdk/ona-api';
import { SignInFlowService } from '../../../shared/services/authentication/sign-in-flow.service';
import { ToastrService } from '../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../utils/api';
import { allRulesMet, passwordRules } from '../../../utils/password-rules';
import { ApiError } from '../../../utils/types/models/api.model';

/** Step 1 of 3, after signing in with a temporary password: choose your own. */
@Component({
  selector: 'ona-choose-password',
  standalone: false,
  templateUrl: './choose-password.component.html',
  styleUrl: './choose-password.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChoosePasswordComponent {
  private readonly signInFlow = inject(SignInFlowService);
  private readonly toastr = inject(ToastrService);
  private readonly adminSignInApi = inject(AdminSignInService);

  protected readonly form = new FormGroup({
    password: new FormControl('', { nonNullable: true }),
    again: new FormControl('', { nonNullable: true }),
  });

  private readonly typed = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  protected readonly rules = computed(() => passwordRules(this.typed(), this.signInFlow.identifier()));

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected submit() {
    if (this.busy()) return;
    const { password, again } = this.form.getRawValue();

    if (!allRulesMet(this.rules())) { this.error.set('Your password needs to meet each rule above.'); return; }
    if (password !== again) { this.error.set("The two passwords don't match."); return; }

    this.error.set('');
    this.busy.set(true);
    this.adminSignInApi.adminSignInControllerChoosePasswordV1({ body: { challengeToken: this.signInFlow.token(), newPassword: password } })
      .pipe(unwrap<SignInChallengeEntity>(), finalize(() => this.busy.set(false))).subscribe({
      next: (challenge) => {
        this.form.reset();
        this.signInFlow.take(challenge);
        this.toastr.showSuccess('Password saved');
        this.signInFlow.continue();
      },
      error: (failure: unknown) => {
        const error = ApiError.from(failure);
        if (!this.signInFlow.handleEnded(error)) this.error.set(error.message);
      },
    });
  }
}
