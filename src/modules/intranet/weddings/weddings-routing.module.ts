import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { WeddingsComponent } from './weddings.component';

const routes: Routes = [
  { path: '', component: WeddingsComponent, title: 'Weddings | Ona Admin' },
  { path: ':id', component: WeddingsComponent, title: 'Weddings | Ona Admin' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class WeddingsRoutingModule {}
