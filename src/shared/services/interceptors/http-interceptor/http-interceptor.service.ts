import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { inject, Injectable, Injector } from '@angular/core';
import { catchError, Observable, switchMap, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiError } from '../../../../utils/types/models/api.model';
import { AuthenticationService, IS_REFRESH } from '../../authentication/authentication.service';
import { ToastrService } from '../../toast/toastr.service';

/** The sign-in steps and refresh don't carry a token and don't trigger a refresh when they fail. */
const PUBLIC_AUTH = /\/admin\/auth\/(sign-in|refresh)/;

/** The codes that mean "not an admin (any more)": a fresh token is tried once before showing no access. */
const NO_ACCESS_CODES = ['FORBIDDEN', 'ADMIN_PASSWORD_SIGN_IN'];

@Injectable()
export class HttpInterceptorService implements HttpInterceptor {
  private toastr = inject(ToastrService);
  // Looked up when a request is made, not when this is created: AuthenticationService itself makes requests.
  private injector = inject(Injector);

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    // Only requests to the API are ours: the bearer token never goes anywhere else (the network monitor's ping, assets).
    if (!request.url.startsWith(environment.apiBaseURL)) return next.handle(request);

    // Block all requests while a deployment is under way
    if (environment.undergoing_deployment) {
      this.toastr.show({
        title: 'Ona is being updated',
        message: 'Ona Admin is unavailable while we update it. Try again in a few minutes.',
        disableTimeout: true,
        type: 'WARNING'
      });

      return throwError(() => new ApiError({
        statusCode: 503, code: 'UNDERGOING_DEPLOYMENT',
        message: 'Ona Admin is unavailable while we update it. Try again in a few minutes.'
      }));
    }

    const auth = this.injector.get(AuthenticationService);
    const isPublic = PUBLIC_AUTH.test(request.url);

    return next.handle(this.withToken(request, auth, isPublic)).pipe(
      catchError((error: unknown) => {
        const apiError = ApiError.from(error);
        if (!(error instanceof HttpErrorResponse) || isPublic || request.context.get(IS_REFRESH)) {
          return throwError(() => apiError);
        }

        // The session ended: say so, and come back to this page after signing in.
        if (apiError.statusCode === 401 && apiError.code === 'SESSION_EXPIRED') {
          auth.expire();
          return throwError(() => apiError);
        }

        const needsFreshToken = apiError.statusCode === 401
          || (apiError.statusCode === 403 && NO_ACCESS_CODES.includes(apiError.code));

        if (!needsFreshToken) return throwError(() => apiError);

        // One shared refresh (however many requests failed together), then this request once more.
        return auth.refresh().pipe(
          catchError((refreshError: unknown) => {
            const failure = ApiError.from(refreshError);
            // Only a rejected refresh ends the session; a dropped connection is just an error.
            if (failure.statusCode === 401 || failure.statusCode === 403) auth.expire();
            return throwError(() => (failure.statusCode === 401 || failure.statusCode === 403) ? apiError : failure);
          }),
          switchMap(() => this.retry(request, auth, next)),
        );
      })
    );
  }

  /** The one retry, with the fresh token. Its answer stands: a second 401 or "no access" ends the session. */
  private retry(request: HttpRequest<unknown>, auth: AuthenticationService, next: HttpHandler) {
    return next.handle(this.withToken(request, auth, false)).pipe(
      catchError((error: unknown) => {
        const apiError = ApiError.from(error);
        if (apiError.statusCode === 401) auth.expire();
        else if (apiError.statusCode === 403 && NO_ACCESS_CODES.includes(apiError.code)) auth.accessRemoved();
        return throwError(() => apiError);
      })
    );
  }

  private withToken(request: HttpRequest<unknown>, auth: AuthenticationService, isPublic: boolean) {
    const token = auth.accessToken();
    if (isPublic || !token) return request;
    return request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
}
