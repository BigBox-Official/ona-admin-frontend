import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { BringThemBackComponent } from './bring-them-back.component';

const routes: Routes = [
  { path: '', component: BringThemBackComponent, title: 'Bring them back | Ona Admin' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class BringThemBackRoutingModule {}
