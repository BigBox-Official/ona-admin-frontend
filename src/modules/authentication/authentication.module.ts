import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthenticationRoutingModule } from './authentication-routing.module';
import { SharedComponentsModule } from '../../shared/shared-components/shared-components.module';
import { SignInComponent } from './sign-in/sign-in.component';
import { ChoosePasswordComponent } from './choose-password/choose-password.component';
import { TwoStepComponent } from './two-step/two-step.component';
import { RecoveryComponent } from './recovery/recovery.component';
import { SetUpComponent } from './set-up/set-up.component';
import { RecoveryCodesComponent } from './recovery-codes/recovery-codes.component';
import { AuthStateComponent } from './auth-state/auth-state.component';

@NgModule({
  declarations: [
    SignInComponent, ChoosePasswordComponent, TwoStepComponent, RecoveryComponent, SetUpComponent, RecoveryCodesComponent,
    AuthStateComponent,
  ],
  imports: [CommonModule, ReactiveFormsModule, RouterLink, SharedComponentsModule, AuthenticationRoutingModule],
})
export class AuthenticationModule {}
