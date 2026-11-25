import { inject, Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, UrlTree } from '@angular/router';
import { SignInFlowService } from '../../services/authentication/sign-in-flow.service';

/**
 * The later sign-in pages only make sense in the middle of a sign-in. Without a challenge (a reload, a typed address)
 * they go back to the first page. `data.needs: 'pending'` is for the recovery codes page, which needs the finished set-up.
 */
@Injectable({
  providedIn: 'root',
})
export class SignInFlowGuard implements CanActivate {
  private signInFlow = inject(SignInFlowService);
  private router = inject(Router);

  canActivate(route: ActivatedRouteSnapshot): boolean | UrlTree {
    const ok = route.data['needs'] === 'pending' ? this.signInFlow.hasPending() : this.signInFlow.hasChallenge();
    return ok || this.router.createUrlTree(['/auth']);
  }
}
