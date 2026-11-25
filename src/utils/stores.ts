/**
 * Everything the portal keeps in the browser (ngx-secure-storage). Nothing about the session beyond the refresh token,
 * and no platform data, is ever written here. Signing out clears all of it except the theme and the device id.
 */
export class Store {
  /** The refresh token: the access token only lives in memory. */
  public static readonly REFRESH_TOKEN = 'rt';
  /** System, Light or Dark. */
  public static readonly THEME = 'ui';
  /** A random UUID per browser, sent at sign-in so signing in again replaces this browser's session. */
  public static readonly DEVICE_ID = 'did';
  /** The page to come back to after the session expired. */
  public static readonly RETURN_URL = 'ru';
}
