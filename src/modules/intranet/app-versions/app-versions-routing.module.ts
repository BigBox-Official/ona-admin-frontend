import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AppVersionsComponent } from './app-versions.component';

const routes: Routes = [
  { path: '', component: AppVersionsComponent, title: 'App versions | Ona Admin' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AppVersionsRoutingModule {}
