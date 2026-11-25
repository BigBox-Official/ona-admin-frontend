import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Tooltip } from 'primeng/tooltip';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { AccountsRoutingModule } from './accounts-routing.module';
import { AccountsComponent } from './accounts.component';
import { AccountDetailComponent } from './account-detail/account-detail.component';
import { AccountOverviewComponent } from './account-overview/account-overview.component';
import { AccountDevicesComponent } from './account-devices/account-devices.component';
import { AccountWeddingsComponent } from './account-weddings/account-weddings.component';

@NgModule({
  declarations: [
    AccountsComponent, AccountDetailComponent, AccountOverviewComponent, AccountDevicesComponent, AccountWeddingsComponent,
  ],
  imports: [CommonModule, ReactiveFormsModule, RouterLink, Tooltip, SharedComponentsModule, AccountsRoutingModule],
})
export class AccountsModule {}
