import { Routes } from '@angular/router';
import { NotLoggedInGuard } from '../shared/guards/auth/not-logged-in.guard';
import { AuthGuard } from '../shared/guards/auth/auth.guard';

// No public pages: `/` is Home for a signed-in admin, `/auth` for everyone else.
export const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () =>
      import('../modules/authentication/authentication.module').then((m) => m.AuthenticationModule),
    canActivate: [NotLoggedInGuard]
  },
  {
    path: '',
    loadChildren: () =>
      import('../modules/intranet/intranet.module').then((m) => m.IntranetModule),
    canActivate: [AuthGuard]
  },
];
