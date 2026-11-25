import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { KeepsakesComponent } from './keepsakes.component';

const routes: Routes = [
  { path: '', component: KeepsakesComponent, title: 'Keepsakes | Ona Admin' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class KeepsakesRoutingModule {}
