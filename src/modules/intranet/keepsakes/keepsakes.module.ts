import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { KeepsakesRoutingModule } from './keepsakes-routing.module';
import { KeepsakesComponent } from './keepsakes.component';

@NgModule({
  declarations: [KeepsakesComponent],
  imports: [CommonModule, SharedComponentsModule, KeepsakesRoutingModule],
})
export class KeepsakesModule {}
