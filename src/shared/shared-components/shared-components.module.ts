import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PipesModule } from '../pipes/pipes.module';
import { IconifyComponent } from '../standalone-components/iconography/iconify/iconify.component';
import { LoadingIconComponent } from '../standalone-components/loaders/loading-icon/loading-icon.component';
import { DialogComponent } from '../standalone-components/dialog/dialog.component';
import { PasswordFieldComponent } from '../standalone-components/password-field/password-field.component';
import { PasswordRulesComponent } from '../standalone-components/password-rules/password-rules.component';
import { QrCodeComponent } from '../standalone-components/qr-code/qr-code.component';
import { DigitsDirective } from '../directives/digits.directive';
import { PageHeadComponent } from '../standalone-components/components/page-head/page-head.component';

@NgModule({
  declarations: [],
  imports: [
    CommonModule,
    PipesModule,
    IconifyComponent,
    LoadingIconComponent,
    PageHeadComponent,
    DialogComponent,
    PasswordFieldComponent,
    PasswordRulesComponent,
    QrCodeComponent,
    DigitsDirective,
  ],
  exports: [
    PipesModule,
    IconifyComponent,
    LoadingIconComponent,
    PageHeadComponent,
    DialogComponent,
    PasswordFieldComponent,
    PasswordRulesComponent,
    QrCodeComponent,
    DigitsDirective,
  ],
})
export class SharedComponentsModule {}
