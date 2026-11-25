import { inject, Injectable } from '@angular/core';
import { CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { map, Observable, of } from 'rxjs';
import { AuthenticationService } from '../../services/authentication/authentication.service';

/**
 * Signed in, or sent to /auth. After a page reload the access token is gone but the refresh token isn't:
 * the session is restored once here (refresh, then who we are) before anything else loads.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthGuard implements CanActivate {
  private auth = inject(AuthenticationService);
  private router = inject(Router);

  canActivate(_route: unknown, state: RouterStateSnapshot): Observable<boolean | UrlTree> {
    if (this.auth.isLoggedIn()) return of(true);

    return this.auth.restoreSession().pipe(
      map((restored) => {
        if (restored) return true;
        this.auth.rememberReturnUrl(state.url);
        return this.router.createUrlTree(['/auth']);
      })
    );
  }
}
