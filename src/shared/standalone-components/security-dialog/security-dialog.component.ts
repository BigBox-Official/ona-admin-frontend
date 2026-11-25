import { ChangeDetectionStrategy, Component, computed, effect, inject, model, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { finalize, Observable } from 'rxjs';
import { AdminSecurityEntity, AdminService, RecoveryCodesEntity, TotpSetupEntity } from '../../../sdk/ona-api';
import { DigitsDirective } from '../../directives/digits.directive';
import { unwrap } from '../../../utils/api';
import { allRulesMet, passwordRules } from '../../../utils/password-rules';
import { relativeTime, shortDate } from '../../../utils/relative-time';
import { ApiError } from '../../../utils/types/models/api.model';
import { AuthenticationService } from '../../services/authentication/authentication.service';
import { ToastrService } from '../../services/toast/toastr.service';
import { UtilityService } from '../../services/utility/utility.service';
import { DialogComponent } from '../dialog/dialog.component';
import { IconifyComponent } from '../iconography/iconify/iconify.component';
import { PasswordFieldComponent } from '../password-field/password-field.component';
import { PasswordRulesComponent } from '../password-rules/password-rules.component';
import { QrCodeComponent } from '../qr-code/qr-code.component';

type View = 'overview' | 'password' | 'codes' | 'codes-shown' | 'move';

/**
 * Under your name in the sidebar: password and two-step sign-in (DESIGN §19.19 "Security"). One dialog that moves between
 * the overview and the four actions. Wrong password or code come back as 422 with their words; they're shown as given.
 * New recovery codes and the new phone's key are held here only until the dialog closes, and never logged.
 */
@Component({
  selector: 'ona-security-dialog',
  imports: [ReactiveFormsModule, DialogComponent, PasswordFieldComponent, PasswordRulesComponent, QrCodeComponent, DigitsDirective, IconifyComponent],
  templateUrl: './security-dialog.component.html',
  styleUrl: './security-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecurityDialogComponent {
  private readonly adminApi = inject(AdminService);
  private readonly auth = inject(AuthenticationService);
  private readonly toastr = inject(ToastrService);
  private readonly utility = inject(UtilityService);

  readonly visible = model(false);

  protected readonly view = signal<View>('overview');
  protected readonly security = signal<AdminSecurityEntity | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly currentPassword = new FormControl('', { nonNullable: true });
  protected readonly newPassword = new FormControl('', { nonNullable: true });
  protected readonly newPasswordAgain = new FormControl('', { nonNullable: true });
  protected readonly code = new FormControl('', { nonNullable: true });

  private readonly typedPassword = toSignal(this.newPassword.valueChanges, { initialValue: '' });
  protected readonly rules = computed(() => {
    const user = this.auth.user();
    return passwordRules(this.typedPassword(), user?.email ?? user?.phone ?? '', user?.name ?? '');
  });

  /** Held until the dialog closes: the new recovery codes, and the new phone's key. */
  protected readonly newCodes = signal<string[]>([]);
  protected readonly newPhone = signal<TotpSetupEntity | null>(null);
  protected readonly groupedKey = computed(() => this.newPhone()?.secret.match(/.{1,4}/g)?.join(' ') ?? '');

  protected readonly username = computed(() => this.auth.user()?.email ?? this.auth.user()?.phone ?? '');

  protected readonly passwordChanged = computed(() => relativeTime(this.security()?.passwordChangedAt));
  protected readonly twoStepSince = computed(() => shortDate(this.security()?.totpEnabledAt));

  protected readonly title = computed(() => ({
    overview: 'Password and two-step sign-in',
    password: 'Change your password',
    codes: 'Get new recovery codes',
    'codes-shown': 'Your new recovery codes',
    move: 'Move to a new phone',
  })[this.view()]);

  protected readonly sub = computed(() => ({
    overview: '',
    password: '',
    codes: 'Your old codes stop working.',
    'codes-shown': 'Shown once. Your old codes no longer work.',
    move: 'Set up the app on your new phone, then confirm here.',
  })[this.view()]);

  constructor() {
    // Opening starts at the overview with fresh numbers; closing forgets the codes and the key.
    effect(() => {
      if (this.visible()) untracked(() => this.open());
      else untracked(() => this.reset());
    });
  }

  private open() {
    this.view.set('overview');
    this.adminApi.adminSecurityControllerOverviewV1().pipe(unwrap<AdminSecurityEntity>()).subscribe({
      next: (security) => this.security.set(security),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  private reset() {
    this.newCodes.set([]);
    this.newPhone.set(null);
    this.clearForm();
  }

  private clearForm() {
    this.currentPassword.reset('');
    this.newPassword.reset('');
    this.newPasswordAgain.reset('');
    this.code.reset('');
    this.error.set('');
  }

  protected go(view: View) {
    this.clearForm();
    this.view.set(view);
  }

  protected close() {
    this.visible.set(false);
  }

  // ---- Change password ----

  protected changePassword() {
    if (this.busy()) return;
    if (!this.currentPassword.value) { this.error.set('Enter your current password.'); return; }
    if (!allRulesMet(this.rules())) { this.error.set('Your new password needs to meet each rule.'); return; }
    if (this.newPassword.value !== this.newPasswordAgain.value) { this.error.set("The two new passwords don't match."); return; }

    const body = { currentPassword: this.currentPassword.value, newPassword: this.newPassword.value };
    this.run(this.adminApi.adminSecurityControllerChangePasswordV1({ body }), () => {
      this.toastr.showSuccess('Password changed. Your other sessions are signed out.');
      this.close();
    });
  }

  // ---- New recovery codes ----

  protected getNewCodes() {
    if (this.busy()) return;
    if (!this.currentPassword.value) { this.error.set('Enter your password.'); return; }
    if (this.code.value.length < 6) { this.error.set('Enter the 6-digit code from your app.'); return; }

    const body = { password: this.currentPassword.value, code: this.code.value };
    this.run(this.adminApi.adminSecurityControllerRecoveryCodesV1({ body }).pipe(unwrap<RecoveryCodesEntity>()), (result) => {
      this.newCodes.set(result.recoveryCodes);
      this.clearForm();
      this.view.set('codes-shown');
    });
  }

  protected copyCodes() {
    this.utility.copyToClipboard(this.newCodes().join('\n'), 'Recovery codes copied');
  }

  protected savedCodes() {
    this.toastr.showSuccess('New recovery codes saved');
    this.close();
  }

  // ---- Move to a new phone: password first (it asks for the new key), then the new phone's code ----

  protected startMoving() {
    if (this.busy()) return;
    if (!this.currentPassword.value) { this.error.set('Enter your password.'); return; }

    this.run(this.adminApi.adminSecurityControllerStartReplacingV1({ body: { password: this.currentPassword.value } }).pipe(unwrap<TotpSetupEntity>()), (setup) => {
      this.newPhone.set(setup);
      this.currentPassword.reset('');
      this.code.reset('');
    });
  }

  protected copyKey() {
    const key = this.newPhone()?.secret;
    if (key) this.utility.copyToClipboard(key, 'Set-up key copied');
  }

  protected confirmMoving() {
    if (this.busy()) return;
    if (this.code.value.length < 6) { this.error.set('Enter the 6-digit code from your new phone.'); return; }

    this.run(this.adminApi.adminSecurityControllerConfirmReplacingV1({ body: { code: this.code.value } }), () => {
      this.toastr.showSuccess('Two-step sign-in moved to your new phone');
      this.close();
    });
  }

  /** One request at a time; the API's words on a failure. */
  private run<T>(request: Observable<T>, done: (result: T) => void) {
    this.error.set('');
    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: done,
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }
}
