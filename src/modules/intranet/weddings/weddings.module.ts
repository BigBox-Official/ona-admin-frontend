import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { WeddingsRoutingModule } from './weddings-routing.module';
import { WeddingsComponent } from './weddings.component';

@NgModule({
  declarations: [WeddingsComponent],
  imports: [CommonModule, SharedComponentsModule, WeddingsRoutingModule],
})
export class WeddingsModule {}
