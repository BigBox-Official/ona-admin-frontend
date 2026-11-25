import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminSignInService, EnrolledEntity, TotpSetupEntity } from '../../../sdk/ona-api';
import { SignInFlowService } from '../../../shared/services/authentication/sign-in-flow.service';
import { UtilityService } from '../../../shared/services/utility/utility.service';
import { unwrap } from '../../../utils/api';
import { ApiError } from '../../../utils/types/models/api.model';

/** Step 2 of 3: scan the QR (drawn here, never sent anywhere) or type the key, then the first code. */
@Component({
  selector: 'ona-set-up',
  standalone: false,
  templateUrl: './set-up.component.html',
  styleUrl: './set-up.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetUpComponent implements OnInit {
  private readonly signInFlow = inject(SignInFlowService);
  private readonly utility = inject(UtilityService);
  private readonly router = inject(Router);
  private readonly adminSignInApi = inject(AdminSignInService);

  protected readonly setup = this.signInFlow.setup;
  protected readonly groupedKey = computed(() => this.setup()?.secret.match(/.{1,4}/g)?.join(' ') ?? '');

  protected readonly code = new FormControl('', { nonNullable: true });
  protected readonly form = new FormGroup({ code: this.code });
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly loadError = signal('');

  ngOnInit() {
    if (!this.setup()) this.load();
  }

  protected load() {
    this.loadError.set('');
    this.adminSignInApi.adminSignInControllerSetUpV1({ body: { challengeToken: this.signInFlow.token() } }).pipe(unwrap<TotpSetupEntity>()).subscribe({
      next: (setup) => this.signInFlow.setup.set(setup),
      error: (failure: unknown) => {
        const error = ApiError.from(failure);
        if (!this.signInFlow.handleEnded(error)) this.loadError.set(error.message);
      },
    });
  }

  protected copyKey() {
    const key = this.setup()?.secret;
    if (key) this.utility.copyToClipboard(key, 'Set-up key copied');
  }

  protected submit() {
    if (this.busy()) return;
    const code = this.code.value;
    if (code.length < 6) { this.error.set('Enter all 6 digits.'); return; }

    this.error.set('');
    this.busy.set(true);
    this.adminSignInApi.adminSignInControllerConfirmV1({ body: { challengeToken: this.signInFlow.token(), code } })
      .pipe(unwrap<EnrolledEntity>(), finalize(() => this.busy.set(false))).subscribe({
      next: (result) => {
        this.signInFlow.enrolled(result);
        this.router.navigateByUrl('/auth/recovery-codes');
      },
      error: (failure: unknown) => {
        const error = ApiError.from(failure);
        this.code.reset('');
        if (!this.signInFlow.handleEnded(error)) this.error.set(error.message);
      },
    });
  }
}
