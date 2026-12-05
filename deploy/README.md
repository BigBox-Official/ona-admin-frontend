# Deploying Ona Admin

The portal is a static site (client-side rendering only): `npm run build:prod` (or `build:staging`) writes it to
`dist/ona-admin/browser`. Any host that serves static files can run it, as long as it does three things:

1. **Sends the security headers** (below). An admin session can read every guest list, so these matter.
2. **Falls back to `index.html`** for any address that isn't a file (`/accounts/123`, `/auth/expired`, a reload).
3. **Is on HTTPS.**

The live portal runs on **Vercel** (`vercel.json` at the repo root), with the API at `https://api.onarsvp.com`. The other host files are kept for reference.

| File | For |
|---|---|
| `_headers.production`, `_headers.staging` | Cloudflare Pages and Netlify. Copy one to the build as `_headers`: `cp deploy/_headers.production dist/ona-admin/browser/_headers` |
| `_redirects` | The same two hosts: the single-page fallback. `cp deploy/_redirects dist/ona-admin/browser/_redirects` |
| `../vercel.json` (repo root) | Vercel, the current host: the same headers and caching, and the single-page fallback as a rewrite. Vercel ignores `_headers` and `_redirects`. If the API's origin changes, change it in `vercel.json` too. |
| `nginx.conf.example`, `nginx-security-headers.conf.example` | nginx on your own server (the second file is the header include; nginx drops server-level headers in a location that sets its own, so each location includes it) |

On another host, send the headers listed in `_headers.production` and add the fallback rule.

## The Content-Security-Policy

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self';
media-src 'self' https:; connect-src 'self' <the API's origin>; object-src 'none'; base-uri 'self'; form-action 'self';
frame-ancestors 'none'; frame-src 'none'; manifest-src 'self'; worker-src 'none'; upgrade-insecure-requests
```

- **`script-src 'self'`**: no inline and no third-party scripts. The build has none (icons, fonts, Bootstrap and the icon loader are
  all bundled, and `inlineCritical` is off in `angular.json` because Angular's inlined-CSS trick puts an `onload` on a link, which
  this policy would block and leave the page unstyled).
- **`style-src 'unsafe-inline'`**: Angular and PrimeNG set inline styles, and a nonce needs a server to make one per response.
  Styles can't run code; scripts stay strict.
- **`connect-src`**: the portal and the API. **It must name the same origin as `apiBaseURL`** in `src/environments/environment.prod.ts`
  (production: `https://api.onarsvp.com`) or `environment.staging.ts` (`https://test.ona.app`). If the API moves, change `environment.prod.ts`, `vercel.json` and `_headers.production` together.
- **`media-src https:`**: music samples play from the `https://` links admins enter. Narrow it to your CDN if you like.
- **`frame-ancestors 'none'`** only works as a header (not a `<meta>`): another reason hosting must send headers.

Checked on 24 Nov 2026 (the production origin has changed since; re-run the check below after a change): the production build, served under exactly this policy, signs in and runs every screen, dialog, drawer and
panel with no violations. To check again after a change: build with `apiBaseURL` pointing at a local API and run
`node scripts/serve-with-csp.mjs <build folder> 4300 <that API origin>` (it applies the policy from `_headers.production`), then open
the portal and watch the console for "Refused to …".

## Before the first release (decisions and one-time setup)

1. **Host:** Vercel (done). Deploy from the repo with `vercel.json`; the project's build command is `npm run build:prod` and its output folder is `dist/ona-admin/browser`.
2. **The portal's address** (now `https://ona-admin-psi.vercel.app`; a custom domain later). The API must allow it: add it to `AllowedOrigins` in ona-api's
   `src/utils/cors/allowedOrigins.ts` (production only lists origins explicitly; development allows any). See
   `docs/API-REQUESTS.md` §5. Without this the browser blocks every request from the portal.
3. **API origins:** production is `https://api.onarsvp.com` (live). Staging (`https://test.ona.app`) came from the codegen configs and is
   unconfirmed.
4. After deploying, check the headers: `curl -sI https://<portal address>/ | grep -iE "content-security|strict-transport|x-frame|nosniff"`,
   and load a deep address (`/accounts`) directly to confirm the fallback.

## Smaller things

- **Icons:** `npm run icons` rewrites `public/assets/icons/icons.json` (about 8 KB) from the icons the source uses. Run it after using a
  new `lucide:` icon; it stops and names any that don't exist.
- **Favicon and logo:** `public/favicon.svg` is the logo's three bars on the sidebar colour. It's a placeholder until the brand mark is
  decided (there's no PNG or `apple-touch-icon` yet, so a phone's home-screen icon will be a screenshot).
- **`50x.html`** is the page nginx shows for a server error; Cloudflare and Netlify have their own.
