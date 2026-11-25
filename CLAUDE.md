# ona-admin

The **admin portal** for **Ona** (from the Yoruba Ọ̀nà: pathway, pattern, design), a wedding invitation and guest management product. A desktop-first Angular web app for Ona staff: accounts, weddings and their guest lists, the music library, keepsake prices and jobs, and the audit log.

Owner: Niel, a senior frontend engineer (Angular, React, React Native) with a UX background. This repo started from his own Angular template. Talk to him as a peer: concise, lead with the recommendation, push back on anything that hurts usability, accessibility, security or feasibility.

@AGENTS.md
@docs/BUILD-PLAN.md

## What is and isn't in this repo
- **In:** everything an Ona admin does:
  - Ona Admin sign-in (password, required authenticator code, recovery codes, first sign-in in three steps) and the Security panel
  - Home (needs attention, replies, platform totals, revenue per currency) and global search
  - Accounts (list, detail, admin access, password and two-step resets, suspend, sign out, delete)
  - Weddings (list, detail, hosts and helpers, the gated guest list, keepsakes, suspend)
  - Music library, Keepsakes (prices and jobs), Payments (which provider takes each currency, and the transaction history), Audit log
- **Not in:**
  - the **API** (`../ona-api`): every rule is enforced there; the portal only mirrors it
  - the **couple app** (`../ona-app`, Expo) and the couple web app (Angular, a later repo)
  - the **guest invitation page** (server-rendered by `ona-api`)

## Reference docs (read the relevant part when a task needs it)
- `docs/ADMIN-API.md`: **the guide to everything the portal needs from the API**: sign-in steps, sessions, every admin endpoint, statuses, rules, error codes and the audit operations. Read §1 and §2 before any API work. The exact field-by-field reference is the admin OpenAPI document (see Stack).
- `docs/DESIGN.md` **§19.19**: the portal's design, the source of truth for screens, states and copy. Also §19.3 and §19.12 (the tokens, light and dark), §17.6 (status colours) and §19.21 (what a deleted account means now).
- `docs/reference/ona-admin.html`: **the clickable prototype of this portal.** Open it in a browser. The sign-in states are reachable from the demo links under the sign-in card; every dialog opens from the real buttons. When a screen is unclear, match the prototype.
- `docs/API-SPEC.md`: the whole API as built (shared conventions in §5). Mostly background here.
- `docs/STACK.md`: stack decisions across all repos.

## Stack
- **Angular 21**, standalone components, signals, OnPush, the new control flow (`AGENTS.md`). TypeScript strict. Vitest for unit tests.
- **Client-side rendering only** (decided in milestone 0): a signed-in staff tool gains nothing from SSR or prerendering.
- **API:** `ona-api`, REST under `/api/v1/admin` (plus `/api/v1/admin/auth`). Locally `http://localhost:3000`.
  - The SDK is generated from the **admin OpenAPI document**, `/admin-api-docs/swagger/api-json` (non-production only), into `src/api/sdk/` with `npm run api:types`. Never edit `src/api/sdk/` or hand-write response types.
  - Responses come wrapped: `{ success, statusCode, message, data, pagination? }`. Errors: `{ success: false, statusCode, code, message, field? }`. Unwrap in one place.
- **UI:** PrimeNG for the complex widgets (tables, dialogs, drawers, tooltips, selects, switches, the 6-digit code input), themed with a preset built from Ona's tokens. Layout and everything else is plain CSS on the tokens. No ng-bootstrap components.
- **Tokens:** `src/styles/tokens.scss` holds the couple app's semantic set, light and dark (DESIGN §19.3, §19.12), copied from the prototype's `:root`. Dark mode is `[data-ui="dark"]` on `<html>`, plus `system`, from the System / Light / Dark switch in the sidebar (saved per browser). They move into `@ona/tokens` later.
- **Fonts:** Fraunces (display) and Manrope (UI), self-hosted. No Google Fonts request.
- **Icons:** Lucide (the same set as the couple app and the prototype). Bundled, never fetched at runtime.
- **Storage:** `ngx-secure-storage` for the refresh token, the theme, the browser's `deviceId` and the page to return to. Its encryption is obfuscation, not protection: the key ships in the bundle.
- **Network:** `ngx-network-monitor` shows the offline indicator.
- **Deploying:** `deploy/` holds the security headers (CSP and the rest), the single-page fallback and an nginx example, host-neutral; `deploy/README.md` says what is still to decide (host, the portal's address and the API's CORS list).

## Invariants (never break these)
1. **Admins never see credentials.** Never display or store guests' personal or edit links, helper invite links, or tokens. A temporary password is shown once, in its dialog, and gone when it closes. The authenticator key and QR exist only during set-up; recovery codes only until they're saved. Never `console.log` any of them.
2. **The guest list is gated and logged.** Never fetch `/admin/weddings/:id/parties` until the admin presses **Show the guest list** (that request sends `opened=true`), never prefetch it, never keep it in storage, and say "This view is logged" above it. The API logs one entry per look (with the total and filters), plus one per search; pages already shown are kept in memory so going back doesn't ask again.
3. **Show the API's error `message` as is.** It's written for the admin. Never show raw codes or stack traces.
4. **API rules show as disabled buttons with a tooltip saying why** (your own account, another admin, purged, inactive), so an admin never presses something that will fail.
5. **Every change confirms with what will happen** and ends "Logged as `operation` with your name." Reasons are required where the API takes one (10 characters or more).
6. **Sessions follow the API:** access token 15 minutes, 12 hours in all, 30 minutes idle. Refresh **on a 401 only** (one shared refresh in flight), never on a timer, because idle is measured by admin requests. `SESSION_EXPIRED` or a failed refresh shows the expired page and returns to the saved page after signing in. A 403 refreshes once before showing "no access".
7. **Tokens:** the access token in memory only (a signal); the refresh token in storage. Nothing else about the session, and no platform data, is written to storage. Signing out clears everything.
8. **Stay under 60 requests a minute:** load one endpoint at a time on a screen; global search runs the two searches together, debounced.
9. **Accessible:** passes AXE, WCAG AA in both themes, full keyboard use, focus moves into dialogs and back, `aria-label` on icon buttons. Desktop-first (1280–1440 px), still usable at 1024 px and on a phone (tables scroll sideways).
10. **No third-party scripts, no analytics, a strict Content-Security-Policy.** An admin session can read every guest list.

## Conventions
- Every component has its own `.ts`, `.html` and `.scss` (`templateUrl` and `styleUrl`). No inline templates or styles, and keep the `.scss` file even when it's empty. This overrides AGENTS.md's "prefer inline templates".
- Follow `AGENTS.md`: standalone components (no `standalone: true`), `input()`/`output()`, `inject()`, signals and `computed()`, OnPush, reactive forms, native control flow, `class`/`style` bindings.
- Keep the template's shape: `src/modules/` for screens (`authentication/` for sign-in, `intranet/<feature>/` for signed-in screens), `src/shared/` for layouts, shared components, guards, interceptors and services, `src/utils/` for constants, stores and helpers. Route files (`*.routes.ts`) with lazy `loadComponent` / `loadChildren`, not NgModules.
- Components call the generated SDK services (`AdminService`, `AdminSignInService`, …) directly, where the request is first needed, and never `HttpClient`. No wrapper service that only forwards to the SDK: write a service only to hold state or logic several components share (`AuthenticationService`, `SignInFlowService`, `AdminStatsService`). Name an injected service after its class without `Service` (`private readonly signInFlow = inject(SignInFlowService)`), except `auth` for `AuthenticationService` and `storage` for `SecureStorageService`. Generated SDK services end in `Api`: `adminApi`, `adminSignInApi`, `accountApi`.
- Lists use **numbered pages** (`?page=&limit=`, shared `ona-pager`): "Showing 26–50 of 312", Previous, the numbers, Next and a **Rows per page** dropdown (25, 50, 100). The main lists keep `page` and `size` in the address; the History tabs and the guest list keep them in the component. Not infinite scroll, not Load more.
- Copy comes from DESIGN.md §19.19 and the prototype word for word. If a string isn't there, write it in the same voice (plain, says what happens) and flag it.
- Don't add a dependency without saying why. Don't overdo it: no abstraction before the second use.

## Commands
```bash
npm install
npm start                 # ng serve on http://localhost:4200
npm run build:local | build:staging | build:prod
npm test
npm run api:types         # regenerate src/api/sdk from a running ona-api (added in milestone 0)
npm run icons             # rewrite public/assets/icons/icons.json from the icons the source uses (run after using a new one)
node scripts/serve-with-csp.mjs <build> 4300 <api origin>   # serve a build under the production Content-Security-Policy
```
- The API must be running (`../ona-api`: `npm run start:dev`). The first admin is made there: `npm run admin:set-password -- <email or phone>` prints a temporary password.
