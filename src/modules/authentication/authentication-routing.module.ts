import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthLayoutComponent } from '../../shared/standalone-components/page-layouts/auth/auth-layout/auth-layout.component';
import { SignInFlowGuard } from '../../shared/guards/auth/sign-in-flow.guard';
import { SignInComponent } from './sign-in/sign-in.component';
import { ChoosePasswordComponent } from './choose-password/choose-password.component';
import { TwoStepComponent } from './two-step/two-step.component';
import { RecoveryComponent } from './recovery/recovery.component';
import { SetUpComponent } from './set-up/set-up.component';
import { RecoveryCodesComponent } from './recovery-codes/recovery-codes.component';
import { AuthStateComponent } from './auth-state/auth-state.component';

const routes: Routes = [
  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      { path: '', component: SignInComponent, title: 'Sign in | Ona Admin' },
      { path: 'expired', component: SignInComponent, data: { banner: 'expired' }, title: 'Session ended | Ona Admin' },
      { path: 'signed-out', component: SignInComponent, data: { banner: 'signed-out' }, title: 'Signed out | Ona Admin' },
      { path: 'password', component: ChoosePasswordComponent, canActivate: [SignInFlowGuard], title: 'Choose your password | Ona Admin' },
      { path: 'two-step', component: TwoStepComponent, canActivate: [SignInFlowGuard], title: 'Two-step sign-in | Ona Admin' },
      { path: 'recovery', component: RecoveryComponent, canActivate: [SignInFlowGuard], title: 'Use a recovery code | Ona Admin' },
      { path: 'set-up', component: SetUpComponent, canActivate: [SignInFlowGuard], title: 'Set up two-step sign-in | Ona Admin' },
      { path: 'recovery-codes', component: RecoveryCodesComponent, canActivate: [SignInFlowGuard], data: { needs: 'pending' }, title: 'Save your recovery codes | Ona Admin' },
      { path: 'access-removed', component: AuthStateComponent, data: { state: 'access-removed' }, title: 'Admin access removed | Ona Admin' },
      { path: 'suspended', component: AuthStateComponent, data: { state: 'suspended' }, title: 'Account suspended | Ona Admin' },
      { path: '**', redirectTo: '' },
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AuthenticationRoutingModule {}
