import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { KeepsakesRoutingModule } from './keepsakes-routing.module';
import { KeepsakesComponent } from './keepsakes.component';
import { KeepsakePricesComponent } from './keepsake-prices/keepsake-prices.component';
import { KeepsakeJobsComponent } from './keepsake-jobs/keepsake-jobs.component';
import { PriceDialogComponent } from './price-dialog/price-dialog.component';
import { AddCurrencyDialogComponent } from './add-currency-dialog/add-currency-dialog.component';

@NgModule({
  declarations: [KeepsakesComponent, KeepsakePricesComponent, KeepsakeJobsComponent, PriceDialogComponent, AddCurrencyDialogComponent],
  imports: [CommonModule, ReactiveFormsModule, RouterLink, SharedComponentsModule, KeepsakesRoutingModule],
})
export class KeepsakesModule {}
