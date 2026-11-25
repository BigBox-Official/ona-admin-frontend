import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, interval } from 'rxjs';
import { AdminSignInService, SignInChallengeEntity } from '../../../sdk/ona-api';
import { AuthenticationService } from '../../../shared/services/authentication/authentication.service';
import { SignInFlowService } from '../../../shared/services/authentication/sign-in-flow.service';
import { unwrap } from '../../../utils/api';
import { deviceName } from '../../../utils/device';
import { ApiError } from '../../../utils/types/models/api.model';

type Banner = 'expired' | 'signed-out' | null;

/**
 * Sign in with email or phone and a password (DESIGN §19.19). The same page, with a note on top, after signing out or
 * when the session ended. Wrong details, "too many attempts" and the later steps follow what the API says.
 */
@Component({
  selector: 'ona-sign-in',
  standalone: false,
  templateUrl: './sign-in.component.html',
  styleUrl: './sign-in.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInComponent implements OnInit {
  private readonly signInFlow = inject(SignInFlowService);
  private readonly auth = inject(AuthenticationService);
  private readonly adminSignInApi = inject(AdminSignInService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly banner: Banner = inject(ActivatedRoute).snapshot.data['banner'] ?? null;
  protected readonly notice = signal<string | null>(null);

  protected readonly form = new FormGroup({
    identifier: new FormControl(this.signInFlow.identifier(), { nonNullable: true }),
    password: new FormControl('', { nonNullable: true }),
  });

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly lockMessage = signal('');
  /** Seconds until sign-in opens again; 0 when it isn't paused. */
  protected readonly lockedFor = signal(0);
  protected readonly locked = computed(() => this.lockedFor() > 0);
  protected readonly lockLabel = computed(() => {
    const seconds = this.lockedFor();
    if (seconds <= 60) return `Try again in ${seconds} second${seconds === 1 ? '' : 's'}`;
    const minutes = Math.ceil(seconds / 60);
    return `Try again in ${minutes} minutes`;
  });

  private readonly identifierBox = viewChild<ElementRef<HTMLInputElement>>('identifierBox');

  constructor() {
    afterNextRender(() => { if (!this.locked()) this.identifierBox()?.nativeElement.focus(); });
  }

  ngOnInit() {
    this.notice.set(this.signInFlow.notice());
    this.signInFlow.notice.set(null);
    const lock = this.signInFlow.lock();
    if (lock) this.startLock(lock.message, lock.until);
  }

  protected submit() {
    if (this.busy() || this.locked()) return;
    const { identifier, password } = this.form.getRawValue();

    if (!identifier.trim() || !password) {
      this.error.set(!identifier.trim() ? 'Enter your email or phone number.' : 'Enter your password.');
      return;
    }

    this.error.set('');
    this.notice.set(null);
    this.busy.set(true);

    this.signInFlow.identifier.set(identifier.trim());

    this.adminSignInApi.adminSignInControllerStartV1({
      body: { identifier: identifier.trim(), password, deviceId: this.auth.deviceId, deviceName: deviceName() },
    }).pipe(unwrap<SignInChallengeEntity>(), finalize(() => this.busy.set(false))).subscribe({
      next: (challenge) => {
        this.form.controls.password.reset('');
        this.signInFlow.take(challenge);
        this.signInFlow.continue();
      },
      error: (failure: unknown) => this.fail(ApiError.from(failure)),
    });
  }

  private fail(error: ApiError) {
    this.form.controls.password.reset('');
    if (error.code === 'SIGN_IN_LOCKED') {
      this.signInFlow.setLock(error);
      const lock = this.signInFlow.lock();
      if (lock) this.startLock(lock.message, lock.until);
    } else if (error.code === 'ACCOUNT_SUSPENDED') {
      this.router.navigateByUrl('/auth/suspended');
    } else {
      // INVALID_CREDENTIALS and everything else: the API's words, as they are.
      this.error.set(error.message);
    }
  }

  /** The form stays closed, counting down, until the API says sign-in is open again. */
  private startLock(message: string, until: number) {
    const remaining = () => Math.max(0, Math.ceil((until - Date.now()) / 1000));
    this.lockMessage.set(message);
    this.lockedFor.set(remaining());
    this.form.disable();
    this.error.set('');

    interval(1000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const seconds = remaining();
      this.lockedFor.set(seconds);
      if (seconds === 0 && this.form.disabled) {
        this.form.enable();
        this.signInFlow.lock.set(null);
        this.lockMessage.set('');
      }
    });
  }
}
