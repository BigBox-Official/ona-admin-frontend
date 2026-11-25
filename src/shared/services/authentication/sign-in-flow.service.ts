import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AdminSessionTokensEntity, EnrolledEntity, SignInChallengeEntity, TotpSetupEntity, UserEntity } from '../../../sdk/ona-api';
import { ApiError } from '../../../utils/types/models/api.model';
import { ToastrService } from '../toast/toastr.service';
import { AuthenticationService } from './authentication.service';

export type SignInStep = 'change_password' | 'enroll' | 'totp';

const ROUTES: Record<SignInStep, string> = {
  change_password: '/auth/password',
  enroll: '/auth/set-up',
  totp: '/auth/two-step',
};

/**
 * Where an admin is between typing their password and having a session, shared by the sign-in pages (each page calls
 * the API itself). Everything here is in memory only: the challenge token lasts 5 minutes, the set-up key and recovery
 * codes exist only until they're saved, and a reload starts again at sign-in. The password is never kept.
 */
@Injectable({
  providedIn: 'root',
})
export class SignInFlowService {
  private readonly auth = inject(AuthenticationService);
  private readonly router = inject(Router);
  private readonly toastr = inject(ToastrService);

  /** What was typed in the first box (never the password). Used for the "doesn't contain your email" rule. */
  readonly identifier = signal('');
  /** Shown once on the sign-in page: e.g. "Sign in again" after an expired challenge. */
  readonly notice = signal<string | null>(null);
  /** Set after too many wrong passwords or codes: when sign-in opens again, and the API's words about it. */
  readonly lock = signal<{ message: string; until: number } | null>(null);
  /** The set-up key and QR source for step 2 of 3. Never logged. */
  readonly setup = signal<TotpSetupEntity | null>(null);
  /** After two-step is turned on: the session and the 10 codes, held until the admin says they've saved them. */
  readonly pending = signal<{ tokens: AdminSessionTokensEntity; recoveryCodes: string[] } | null>(null);

  private readonly challenge = signal<string | null>(null);
  private readonly step = signal<SignInStep | null>(null);
  readonly hasChallenge = computed(() => !!this.challenge());
  readonly hasPending = computed(() => !!this.pending());

  /** The challenge token to send with the next step. */
  token(): string {
    return this.challenge() ?? '';
  }

  /** The API accepted a step and asked for another: keep its new challenge. */
  take(next: SignInChallengeEntity) {
    this.challenge.set(next.challengeToken);
    this.step.set(next.next);
  }

  /** Go to the page for the step the API asked for. */
  continue() {
    const next = this.step();
    if (next) this.router.navigateByUrl(ROUTES[next]);
  }

  /** Two-step is on: hold the session and the codes until they're saved (step 3 of 3). */
  enrolled(result: EnrolledEntity) {
    this.setup.set(null);
    this.challenge.set(null);
    this.pending.set({
      tokens: { access: result.access, refresh: result.refresh, user: result.user },
      recoveryCodes: result.recoveryCodes,
    });
  }

  /** Step 3 of 3 done: only now does the session start. */
  finishSetup() {
    const pending = this.pending();
    if (pending) this.complete(pending.tokens, 'Two-step sign-in is on');
  }

  /** Every step done: start the session, forget the sign-in, and go back to where the admin was. */
  complete(tokens: { access: string; refresh: string; user: UserEntity }, message?: string) {
    this.auth.startSession(tokens);
    this.reset();
    this.toastr.showSuccess(message ?? `Signed in as ${tokens.user.name ?? tokens.user.email ?? tokens.user.phone ?? 'admin'}`);
    this.router.navigateByUrl(this.auth.consumeReturnUrl());
  }

  /**
   * Failures that end the sign-in in progress wherever they happen: the challenge ran out, too many tries, a suspended
   * account. They send the admin to the right page and return true; anything else is the page's own to show.
   */
  handleEnded(error: ApiError): boolean {
    if (error.code === 'SIGN_IN_EXPIRED') {
      this.reset();
      this.notice.set(error.message);
    } else if (error.code === 'SIGN_IN_LOCKED') {
      this.reset();
      this.setLock(error);
    } else if (error.code === 'ACCOUNT_SUSPENDED') {
      this.reset();
      this.router.navigateByUrl('/auth/suspended');
      return true;
    } else {
      return false;
    }
    this.router.navigateByUrl('/auth');
    return true;
  }

  /** `429 SIGN_IN_LOCKED`: the sign-in page counts down `retryAfter` and keeps the form closed until then. */
  setLock(error: ApiError) {
    this.lock.set({ message: error.message, until: Date.now() + (error.retryAfter ?? 15 * 60) * 1000 });
  }

  /** Forget everything about a sign-in in progress. */
  reset() {
    this.challenge.set(null);
    this.step.set(null);
    this.setup.set(null);
    this.pending.set(null);
  }
}
