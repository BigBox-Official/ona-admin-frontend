import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { WeddingsRoutingModule } from './weddings-routing.module';
import { WeddingsComponent } from './weddings.component';
import { WeddingDetailComponent } from './wedding-detail/wedding-detail.component';
import { WeddingOverviewComponent } from './wedding-overview/wedding-overview.component';
import { WeddingPeopleComponent } from './wedding-people/wedding-people.component';
import { WeddingGuestsComponent } from './wedding-guests/wedding-guests.component';
import { WeddingKeepsakesComponent } from './wedding-keepsakes/wedding-keepsakes.component';

@NgModule({
  declarations: [
    WeddingsComponent, WeddingDetailComponent, WeddingOverviewComponent, WeddingPeopleComponent, WeddingGuestsComponent,
    WeddingKeepsakesComponent,
  ],
  imports: [CommonModule, ReactiveFormsModule, RouterLink, SharedComponentsModule, WeddingsRoutingModule],
})
export class WeddingsModule {}
