import { inject, Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { AuthenticationService } from '../../services/authentication/authentication.service';

/** The /auth pages are for signed-out admins: a signed-in one goes to Home. */
@Injectable({
  providedIn: 'root',
})
export class NotLoggedInGuard implements CanActivate {
  private auth = inject(AuthenticationService);
  private router = inject(Router);

  canActivate(): boolean | UrlTree {
    return this.auth.isLoggedIn() ? this.router.createUrlTree(['/']) : true;
  }
}
