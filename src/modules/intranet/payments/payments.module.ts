import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Drawer } from 'primeng/drawer';
import { Tooltip } from 'primeng/tooltip';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { PaymentsRoutingModule } from './payments-routing.module';
import { PaymentsComponent } from './payments.component';
import { PaymentProvidersComponent } from './payment-providers/payment-providers.component';
import { ProviderDialogComponent } from './payment-providers/provider-dialog/provider-dialog.component';
import { TransactionsComponent } from './transactions/transactions.component';
import { TransactionDrawerComponent } from './transactions/transaction-drawer/transaction-drawer.component';

@NgModule({
  declarations: [PaymentsComponent, PaymentProvidersComponent, ProviderDialogComponent, TransactionsComponent, TransactionDrawerComponent],
  imports: [CommonModule, ReactiveFormsModule, RouterLink, Drawer, Tooltip, SharedComponentsModule, PaymentsRoutingModule],
})
export class PaymentsModule {}
