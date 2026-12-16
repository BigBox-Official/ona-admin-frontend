import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { IntranetLayoutComponent } from '../../shared/standalone-components/page-layouts/intranet/intranet-layout/intranet-layout.component';
import { Error404Component } from './error404/error404.component';

const routes: Routes = [
  {
    path: '',
    component: IntranetLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', loadChildren: () => import('./home/home.module').then((m) => m.HomeModule) },
      { path: 'accounts', loadChildren: () => import('./accounts/accounts.module').then((m) => m.AccountsModule) },
      { path: 'weddings', loadChildren: () => import('./weddings/weddings.module').then((m) => m.WeddingsModule) },
      { path: 'music', loadChildren: () => import('./music-library/music-library.module').then((m) => m.MusicLibraryModule) },
      { path: 'keepsakes', loadChildren: () => import('./keepsakes/keepsakes.module').then((m) => m.KeepsakesModule) },
      { path: 'messages', loadChildren: () => import('./messages/messages.module').then((m) => m.MessagesModule) },
      { path: 'bring-them-back', loadChildren: () => import('./bring-them-back/bring-them-back.module').then((m) => m.BringThemBackModule) },
      { path: 'notices', loadChildren: () => import('./notices/notices.module').then((m) => m.NoticesModule) },
      { path: 'app-versions', loadChildren: () => import('./app-versions/app-versions.module').then((m) => m.AppVersionsModule) },
      { path: 'payments', loadChildren: () => import('./payments/payments.module').then((m) => m.PaymentsModule) },
      { path: 'audit-log', loadChildren: () => import('./audit-log/audit-log.module').then((m) => m.AuditLogModule) },
      { path: '**', component: Error404Component, title: 'Not found | Ona Admin' },
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class IntranetRoutingModule {}
