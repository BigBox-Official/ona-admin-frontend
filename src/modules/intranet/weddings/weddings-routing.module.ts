import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { WeddingsComponent } from './weddings.component';
import { WeddingDetailComponent } from './wedding-detail/wedding-detail.component';

const routes: Routes = [
  { path: '', component: WeddingsComponent, title: 'Weddings | Ona Admin' },
  { path: ':id', component: WeddingDetailComponent, title: 'Wedding | Ona Admin' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class WeddingsRoutingModule {}
