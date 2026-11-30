import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpContext, HttpContextToken } from '@angular/common/http';
import { Router } from '@angular/router';
import { SecureStorageService } from 'ngx-secure-storage';
import { catchError, finalize, map, Observable, of, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { AccountService, AdminSignInService, UserEntity } from '../../../sdk/ona-api';
import { AdminStatsService } from '../admin/admin-stats.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { UnreadMessagesService } from '../messages/unread-messages.service';
import { Store } from '../../../utils/constants/stores';
import { unwrap } from '../../../utils/api';
import { ApiError } from '../../../utils/types/models/api.model';

/** Set on the refresh call itself, so the interceptor never tries to refresh a refresh. */
export const IS_REFRESH = new HttpContextToken<boolean>(() => false);

/**
 * The admin's session. The access token (15 minutes) lives in memory only, in a signal; the refresh token is the one
 * thing kept in storage. Refresh happens on a 401 and nowhere else (idle time is measured by admin requests, so a timer
 * would keep a session alive that should end). Sessions end after 12 hours in all, or 30 minutes idle.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthenticationService {
  private storage = inject(SecureStorageService);
  private router = inject(Router);
  private adminSignInApi = inject(AdminSignInService);
  private accountApi = inject(AccountService);
  private adminStats = inject(AdminStatsService);
  private maintenance = inject(MaintenanceService);
  private unreadMessages = inject(UnreadMessagesService);

  private readonly accessSignal = signal<string | null>(null);
  private readonly userSignal = signal<UserEntity | null>(null);

  readonly accessToken = this.accessSignal.asReadonly();
  readonly user = this.userSignal.asReadonly();
  readonly isLoggedIn = computed(() => !!this.accessSignal());

  /** One refresh in flight at a time: the API rotates the refresh token, so a second concurrent one would revoke the session. */
  private refreshInFlight$?: Observable<string>;

  /** A UUID per browser, sent at sign-in. Not secret; it only lets a new sign-in here replace this browser's old session. */
  get deviceId(): string {
    let id: string | null = this.storage.retrieve(Store.DEVICE_ID);
    if (!id) {
      id = crypto.randomUUID();
      this.storage.store(Store.DEVICE_ID, id);
    }
    return id;
  }

  /** True when a reload left us with a refresh token but no access token yet. */
  get hasStoredSession(): boolean {
    return !!this.storage.retrieve(Store.REFRESH_TOKEN);
  }

  /** Called when sign-in finishes (and after a reload restores the session). */
  startSession(tokens: { access: string; refresh: string; user?: UserEntity }) {
    this.accessSignal.set(tokens.access);
    this.storage.store(Store.REFRESH_TOKEN, tokens.refresh);
    if (tokens.user) this.userSignal.set(tokens.user);
  }

  /**
   * One shared refresh. Emits the new access token, or errors with an ApiError.
   * Only a rejected refresh (401/403) ends the session: a dropped connection or a 5xx leaves it alone.
   */
  refresh(): Observable<string> {
    if (this.refreshInFlight$) return this.refreshInFlight$;

    const refresh: string | null = this.storage.retrieve(Store.REFRESH_TOKEN);
    if (!refresh) {
      return throwError(() => new ApiError({
        statusCode: 401, code: 'UNAUTHENTICATED', message: 'Sign in to continue.'
      }));
    }

    this.refreshInFlight$ = this.adminSignInApi
      .adminSignInControllerRefreshV1({ body: { refresh } }, new HttpContext().set(IS_REFRESH, true))
      .pipe(
        unwrap<{ access: string; refresh: string }>(),
        tap((tokens) => this.startSession(tokens)),
        map((tokens) => tokens.access),
        finalize(() => { this.refreshInFlight$ = undefined; }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    return this.refreshInFlight$;
  }

  /** After a reload: get an access token from the refresh token, then who we are. False means sign in again. */
  restoreSession(): Observable<boolean> {
    if (this.isLoggedIn()) return of(true);
    if (!this.hasStoredSession) return of(false);

    return this.refresh().pipe(
      switchMap(() => this.accountApi.usersControllerGetMeV1().pipe(unwrap<UserEntity>())),
      tap((user) => this.userSignal.set(user)),
      map(() => true),
      catchError((error) => {
        const apiError = ApiError.from(error);
        // Only a rejected refresh means the session is over; a dropped connection shouldn't sign anyone out.
        if (apiError.statusCode === 401 || apiError.statusCode === 403) this.clear();
        return of(false);
      }),
    );
  }

  // ---- The ways a session ends ----

  /** SESSION_EXPIRED, or a refresh the API rejected: the expired page, then back to where the admin was. */
  expire() {
    this.rememberReturnUrl(this.router.url);
    this.clear();
    this.router.navigateByUrl('/auth/expired');
  }

  /** A 403 that a fresh token didn't fix: admin access was removed while signed in. */
  accessRemoved() {
    this.clear();
    this.router.navigateByUrl('/auth/access-removed');
  }

  /** The admin's own Sign out. The session is cleared even if the call fails. */
  signOut() {
    this.adminSignInApi.adminSignInControllerSignOutV1()
      .pipe(catchError(() => of(undefined)), finalize(() => {
        this.clear();
        this.router.navigateByUrl('/auth/signed-out');
      }))
      .subscribe();
  }

  /** Forget the session: the access token, who we are and the refresh token. */
  clear() {
    this.accessSignal.set(null);
    this.userSignal.set(null);
    this.adminStats.clear();
    this.maintenance.clear();
    this.unreadMessages.clear();
    this.storage.delete(Store.REFRESH_TOKEN);
  }

  // ---- The page to come back to ----

  rememberReturnUrl(url: string) {
    if (url && !url.startsWith('/auth')) this.storage.store(Store.RETURN_URL, url, true);
  }

  /** Reads and forgets it. Only a path inside the portal is ever used. */
  consumeReturnUrl(): string {
    const url: string | null = this.storage.retrieve(Store.RETURN_URL, true);
    this.storage.delete(Store.RETURN_URL);
    return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
  }
}
