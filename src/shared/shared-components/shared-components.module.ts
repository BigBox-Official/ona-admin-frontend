import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PipesModule } from '../pipes/pipes.module';
import { IconifyComponent } from '../standalone-components/iconography/iconify/iconify.component';
import { LoadingIconComponent } from '../standalone-components/loaders/loading-icon/loading-icon.component';
import { AuditHistoryComponent } from '../standalone-components/audit-history/audit-history.component';
import { EntityPickerComponent } from '../standalone-components/entity-picker/entity-picker.component';
import { AuditTableComponent } from '../standalone-components/audit-table/audit-table.component';
import { ConfirmDialogComponent } from '../standalone-components/confirm-dialog/confirm-dialog.component';
import { TempPasswordDialogComponent } from '../standalone-components/temp-password-dialog/temp-password-dialog.component';
import { DialogComponent } from '../standalone-components/dialog/dialog.component';
import { PasswordFieldComponent } from '../standalone-components/password-field/password-field.component';
import { PasswordRulesComponent } from '../standalone-components/password-rules/password-rules.component';
import { QrCodeComponent } from '../standalone-components/qr-code/qr-code.component';
import { DigitsDirective } from '../directives/digits.directive';
import { DrawerFocusDirective } from '../directives/drawer-focus.directive';
import { RefundDialogComponent } from '../standalone-components/refund-dialog/refund-dialog.component';
import { PagerComponent } from '../standalone-components/pager/pager.component';
import { PageHeadComponent } from '../standalone-components/components/page-head/page-head.component';

@NgModule({
  declarations: [],
  imports: [
    CommonModule,
    PipesModule,
    IconifyComponent,
    LoadingIconComponent,
    PageHeadComponent,
    PagerComponent,
    RefundDialogComponent,
    DialogComponent,
    ConfirmDialogComponent,
    TempPasswordDialogComponent,
    AuditTableComponent,
    AuditHistoryComponent,
    EntityPickerComponent,
    PasswordFieldComponent,
    PasswordRulesComponent,
    QrCodeComponent,
    DigitsDirective,
    DrawerFocusDirective,
  ],
  exports: [
    PipesModule,
    IconifyComponent,
    LoadingIconComponent,
    PageHeadComponent,
    PagerComponent,
    RefundDialogComponent,
    DialogComponent,
    ConfirmDialogComponent,
    TempPasswordDialogComponent,
    AuditTableComponent,
    AuditHistoryComponent,
    EntityPickerComponent,
    PasswordFieldComponent,
    PasswordRulesComponent,
    QrCodeComponent,
    DigitsDirective,
    DrawerFocusDirective,
  ],
})
export class SharedComponentsModule {}
