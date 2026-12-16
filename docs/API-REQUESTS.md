# Requests for ona-api from ona-admin

**Status, 23 Nov 2026: both are done in ona-api and used by ona-admin** (the `page` parameter, `pageCount`, the `opened` flag with one audit entry per look, and the path parameters on the remove-price route). The rest of this file is kept as the record of what was asked.

**Request 5 (24 Nov 2026, last section) is new and open:** add the portal's production (and staging) address to the API's CORS list; the address isn't decided yet.

**Request 4 (24 Nov 2026, last section) is also done and used:** `refundRequestedAt` and `refundPendingAmount` (a refund that was asked for shows after a reload and to other admins; the refund route counts pending amounts against what is left, and answers `409 REFUND_IN_PROGRESS` when everything left is waiting; 534 ona-api tests pass).

**Request 3 (23 Nov 2026, below) is also done** (`chosen`, `from` in the audit entries, the typed path parameter, one lookup per currency) and used by ona-admin: it came from checking `GET/PUT/DELETE /admin/payments/currencies`, whose e2e suite passes (11 of 11).

Written 23 Nov 2026 by the ona-admin side. Two changes, in order of importance. Everything is under `src/domains/admin` in `ona-api`. Nothing here touches the couple app's endpoints.

---

## 1. Numbered pages on the admin lists (`page`, alongside `cursor`)

### Why
The admin portal wants numbered pagination ("1 2 3 … 12", Prev/Next, a page-size dropdown and "Showing 26–50 of 312") on every admin table, not only a **Load 25 more** button.

The admin lists use keyset cursors only (`?cursor=&limit=`). A cursor is an opaque "after this row" token, so a client can move forward one page at a time and cannot jump to page 7. On the guest list it is worse: walking pages 1 to 6 to reach page 7 means six requests that each expose guest data, only to land on page 7.

`limit` already accepts 1 to 100, so the page-size dropdown (25, 50, 100) needs **no** API change. Only jumping to a page does.

### What to add
Add an optional `page` query parameter to `AdminListDto` (`dto/admin-list.dto.ts`), which every admin list DTO extends:

```ts
@ApiPropertyOptional({
  minimum: 1,
  description: 'Page number, from 1. Use instead of cursor to jump to a page. Not allowed together with cursor.',
})
@IsOptional()
@Type(() => Number)
@IsInt()
@Min(1)
page?: number;
```

Rules:
- **`page` and `cursor` are mutually exclusive.** Sending both is a `422 VALIDATION_FAILED` with `field: 'page'` and a plain message ("Use either page or cursor, not both."). Sending neither is page 1 as today, so existing clients (including the couple-facing ones, if any use these) keep working.
- **Same ordering as today**, newest first by the timestamp then `id` (`[{ createdAt: 'desc' }, { id: 'desc' }]`, or `at` for audit logs). That order is already total and stable, so `skip` is deterministic.
- **A page past the end is not an error.** Return `data: []` with the real `total`, so the portal can clamp itself when rows were deleted meanwhile.
- **Cap the offset** to protect the database from `?page=99999999`: for example reject `(page - 1) * limit > 10_000` with a 422 ("That page is too far down. Narrow your search."). Pick whatever number you're comfortable with; 10,000 rows is far beyond what a person pages through, and search and filters cover the rest.
- Keep `limit` as it is: default 25, max 100.

### The shared helper
`utils/admin-page.ts` has `newestAfter()` and `toPage()`. Suggested shape:

```ts
/** Rows to skip for a numbered page; undefined when using a cursor or the first page. */
export function pageSkip(page: number | undefined, limit: number, cursor?: string) {
  if (page === undefined) return undefined;
  if (cursor) throw validationFailed('page', 'Use either page or cursor, not both.');
  const skip = (page - 1) * limit;
  if (skip > MAX_ADMIN_OFFSET) throw validationFailed('page', 'That page is too far down. Narrow your search.');
  return skip;
}
```

Then in each service's `findMany`: `skip: pageSkip(filter.page, limit, filter.cursor)` next to the existing `take: limit + 1` (keep the `+ 1` so `hasNextPage` still works).

### Response
`pagination` stays as it is and gains two fields when a numbered page was asked for (harmless extras otherwise, so add them always):

```json
"pagination": {
  "total": 312,
  "limit": 25,
  "hasNextPage": true,
  "nextCursor": "…",
  "page": 3,
  "pageCount": 13
}
```

- `page`: the page returned (1 when neither `page` nor `cursor` was sent; for a cursor request it may be omitted, since it isn't known).
- `pageCount`: `Math.max(1, Math.ceil(total / limit))`.
- Keep `nextCursor` so "Load more" style clients still work.

`toPage()` already receives `total` and `limit`, so it's a small change there.

### Endpoints affected
All five use `AdminListDto` or `AdminSearchListDto` and `toPage()`:

| Endpoint | Service | Order field |
|---|---|---|
| `GET /admin/users` | `users/admin-users.service.ts` | `createdAt` |
| `GET /admin/weddings` | `weddings/admin-weddings.service.ts` (`list`) | `createdAt` |
| `GET /admin/weddings/:id/parties` | `weddings/admin-weddings.service.ts` (`guests`) | `createdAt` |
| `GET /admin/keepsakes` (jobs) | `keepsakes/admin-keepsakes.service.ts` | `createdAt` |
| `GET /admin/audit-logs` | `audit-logs/audit-logs.service.ts` | `at` |

(`GET /admin/music` and `GET /admin/keepsakes/prices` return everything and are not paged.)

### The guest list's audit entry: log once per look, not once per page
Today `wedding.guests_viewed` is written on every request, with `meta { parties: page.data.length, searched, includeRemoved }`. With numbered pages that becomes a pile of near-identical rows, so change it to **one entry per look**, recording what was made reachable instead of what one page held.

**New `meta`:** `{ total, searched, includeRemoved, limit }`
- `total`: the number of parties the request matches (the `total` already computed for `pagination`), replacing `parties`.
- `searched`, `includeRemoved`: as today. **Never log the search term** (it can be a guest's name). Never hash it either: names are guessable, so a hash is the term in disguise.
- `limit`: the page size asked for.

**When to write an entry:**
1. **The first request of a look**: the same admin and wedding with no matching entry inside the window below.
2. **Every search.** A search is a different, targeted lookup, so it is always its own entry and is never deduped. Without this, searching "Ada" (1 result) then "Bola" (1 result) would write identical metas and the second lookup would go unrecorded.
3. **When `includeRemoved` changes**, because it widens what can be seen.
4. **When the window has lapsed** (see below).

**When not to write one:** turning pages, jumping to a page, or changing `limit` within the same plain-browsing look. The same guests are reachable either way, and `total` already bounds what the admin can have seen.

**Dedupe on the server, never on a client flag.** The server decides whether to skip, by looking for an existing `wedding.guests_viewed` entry from the same admin for the same wedding with the same `includeRemoved`, `searched = false` and `total` (within the window), or by keeping that key in a short-lived cache. A client must not be able to say "I've already logged this", because a script could use that to read guest data unlogged. A client-sent flag may only add entries, never remove them (next point).

**Window:** 15 minutes (one constant, easy to change). Within it, further plain-browsing requests write nothing. After it, the next request writes a new entry.

**Optional `opened=true` query flag** on `GET /admin/weddings/:id/parties`: when present, always write an entry, skipping the dedupe. The portal sends it on the request made by pressing **Show the guest list**, because that gate resets whenever the admin leaves the tab, and coming back should be a new look even inside the window. It can only add entries, so it can't be used to avoid logging. It isn't needed on page turns, searches or toggles.

**What this gives up, knowingly:** the log now says how much was reachable, not how far the admin read, so glancing at the first 25 guests and reading all 81 look the same. A burst of page requests (scraping) also shows as one entry. The rate limit (60 requests a minute) and the wedding's own `total` still bound it. If that signal is wanted back later, update the same entry in place with `pagesViewed` and `lastViewedAt`, at the cost of making that row mutable; this brief doesn't ask for it.

**Docs:** update the `wedding.guests_viewed` row in `docs/ADMIN-API.md` §6 (the `meta` columns, the one-entry-per-look rule, the window), and the sentence in §1 that says every page is logged. Update the doc comment above `AdminWeddingsService.guests()` too.

**Tests:** first request writes one entry with `total`; page 2 and a different `limit` within the window write none; two different searches write two entries (the term is in neither); toggling `includeRemoved` writes one; a request after the window writes one; `opened=true` always writes one; the entry never contains the search term; another admin's earlier look doesn't suppress this admin's entry.

The portal keeps pages already viewed in memory while the admin stays on the Guest list tab, so going back to a page it already showed doesn't call the API again. Nothing about that needs the API.

### Also update
- `docs/ADMIN-API.md` §2 ("Pagination"): describe `page`, `pageCount`, the mutual exclusion with `cursor`, and the offset cap. Copy the same into `docs/API-SPEC.md` §5.
- The Swagger text on `AdminListDto`.
- Tests: page 1 equals the no-parameter result; page 2 equals following `nextCursor`; `page` plus `cursor` is 422; a page past the end is empty with the right `total`; an offset over the cap is 422; `pageCount` for `total` 0, 25, 26 and 100.

### What ona-admin does after this ships
Regenerates the SDK (`npm run codegen:local`), then builds one shared pager (numbers, Prev/Next, a 25/50/100 dropdown, "Showing 26–50 of 312") used by every table, and removes the **Load 25 more** buttons. Until then the portal keeps the cursor buttons and adds only the page-size dropdown.

---

## 2. Missing path parameters on `DELETE /admin/keepsakes/prices/{design}/{currency}`

The admin OpenAPI document doesn't declare `design` and `currency` for this route, so the generated SDK method `adminKeepsakesControllerRemovePriceV1` has no way to send them (it would request the literal `{design}/{currency}`). ona-admin has a stopgap (`src/modules/intranet/keepsakes/remove-price.ts`) that builds the address itself.

**Fix:** add `@ApiParam({ name: 'design', enum: <the keepsake design enum> })` and `@ApiParam({ name: 'currency', description: 'ISO currency code, e.g. NGN' })` to the controller method in `domains/admin/keepsakes/`, and check that other admin routes with path parameters declare theirs too (`grep -n "@Delete\|@Get\|@Patch\|@Put" ` against the `@ApiParam` / `@Param` decorators).

ona-admin then regenerates the SDK, calls the generated method in `price-dialog` and `keepsake-prices`, and deletes the stopgap.

---

## 3. Follow-ups on `/admin/payments/currencies`

Checked 23 Nov 2026 against `domains/admin/payments` and the generated SDK. The routes, rules and audit entries work as documented and `test/payment-currencies.e2e-spec.ts` passes (10 of 10). Four small things, in order of how much the portal gains. None blocks anything.

### 3.1 Say whether a choice exists, even when it can't be used
`source: 'none'` today means two different things: an admin chose a provider that has since been switched off, or no provider can charge the currency at all. The portal can't tell them apart, so for the first case it can't say "Paystack was chosen but is switched off" or offer **Use the default** (it only offers that when `source` is `admin`).

**Add to `AdminPaymentCurrencyEntity`:**
```ts
@ApiProperty({
  enum: CHECKOUT_PROVIDERS, enumName: 'CheckoutProvider', nullable: true,
  description: 'The provider an admin chose for this currency, even if it can’t take payments now (switched off, or no longer able to charge it); null when there is no choice',
})
chosen!: string | null;
```
In `currencies()` that is `chosen.get(currency) ?? null` (the `chosen` map is already built). `provider` and `source` stay exactly as they are.

### 3.2 Record the previous provider in the audit entry
`payment_currency.set` logs `{ currency, provider }`. Add `from`: the provider the currency had before (`null` when there was no choice), so History can read "GHS: Paystack → Flutterwave". Read it inside the same transaction, before the `upsert` (`tx.paymentCurrency.findUnique`). Document it in the `payment_currency.set` row of `docs/ADMIN-API.md` §6 and add one assertion to the audit test. For `payment_currency.removed`, the same field (`from`: the provider that was chosen) is useful for the same reason.

### 3.3 Type the path parameter on `DELETE /admin/payments/currencies/{currency}`
The generated SDK has `currency: any` for this route, because the `@ApiParam` has no schema. Add `schema: { type: 'string' }` (or `type: String`) to the existing `@ApiParam({ name: 'currency', … })` in `admin-payments.controller.ts`, then ona-admin regenerates. (Same cause as request 2 earlier: the OpenAPI document only knows what `@ApiParam` says.)

### 3.4 One query per currency in `currencies()`
`AdminPaymentsService.currencies()` already loads every choice, then calls `providers.forCurrency(currency)` for each currency, and that does a `findUnique` per currency again. With a dozen currencies it's fine; if the list grows, resolve from the `choices` map already in memory instead (same rule: a choice wins if its provider is on and can charge it, else null; with no choice, the first provider that can). Low priority.

---

## 4. Show that a refund was asked for (`refundRequestedAt`, `refundPendingAmount`)

Written 24 Nov 2026. Everything here is in `domains/admin` (the refund route, the purchase view, the transaction views).

### Why
`POST …/keepsake-purchases/:purchaseId/refund-payment` only asks the provider. The purchase stays `paid` and the design stays unlocked until the provider's notification arrives (minutes, sometimes longer). Nothing in the API says "a refund was asked for", so:
- After a reload, or to a second admin, a payment with a refund in flight looks exactly like one that was never refunded, and **Refund payment** is offered again. The only guard is the one-minute `REFUND_IN_PROGRESS` lock; after that a second request goes to the provider (it refuses an amount past the price, but two part-refunds of the right size would both go through).
- Support can't answer "did anyone already start this refund?" except by reading the audit log.

ona-admin has no way around this: it remembers what was asked only while its page is open (a payment shows **Refund requested** until the page is reloaded).

### What to add
On `AdminKeepsakePurchaseEntity`, `AdminTransactionEntity` and `AdminTransactionDetailEntity`:

```ts
@ApiProperty({ nullable: true, description: 'When the latest refund was asked of the provider and has not been confirmed yet; null when none is waiting' })
refundRequestedAt!: Date | null;

@ApiProperty({ description: 'Minor units asked back and not yet confirmed by the provider (0 when none is waiting)' })
refundPendingAmount!: number;
```

**How it's kept.** Record each accepted request when the audit entry is written (same place in `refundKeepsakePayment`): a row such as `transaction_refund_requests { id, transactionId, amount, createdAt, resolvedAt null }`. The provider's refund notification (the same handler that records the confirmed refund and moves `refundedAmount`) sets `resolvedAt` on the oldest unresolved request with that amount, or on all of them for a refund in full. A failed or reversed refund notification, if the provider sends one, resolves it too. `refundPendingAmount` is the sum of the unresolved amounts; `refundRequestedAt` is the newest unresolved `createdAt`.

**Stale requests.** A request the provider never confirms would show as pending for ever. Treat one older than, say, 7 days as unresolved-but-expired: stop counting it in `refundPendingAmount`, keep it in the audit log, and let a later request through. One constant, easy to change.

### Use it in the refund route
Count pending amounts against what is left, the way confirmed part-refunds are: `remaining = amount - refundedAmount - refundPendingAmount`. A request over that is `422 VALIDATION_FAILED` (`field: amount`), and when `remaining` is 0 but something is pending, answer `409 REFUND_IN_PROGRESS` ("A refund of ₦X is already waiting for Paystack to confirm") rather than `NOT_REFUNDABLE_HERE`. The one-minute lock can stay as the guard against a double click; this is the guard against a second admin and a reload.

### What ona-admin does after this ships
Regenerates the SDK, then shows **Refund requested: ₦X, waiting for Paystack** from `refundPendingAmount` and `refundRequestedAt` on the wedding's Keepsakes tab (card and history), the Transactions table and the payment panel; offers **Refund payment** only for what is left after the pending amount; and drops its in-page memory.

### Tests
A request writes one pending row and `refundPendingAmount` shows it on the purchase and on both transaction routes; the confirming notification clears it and moves `refundedAmount`; a second request for more than is left (price less confirmed less pending) is 422; a request while everything is pending is 409 `REFUND_IN_PROGRESS`; a request older than the expiry no longer counts; a failed refund frees the amount.

---

## 5. Allow the portal's address in production CORS

Written 24 Nov 2026, while getting the portal ready to ship.

The portal is a separate site that calls the API from the browser, so the API must list its address as an allowed origin. Development allows any origin; production doesn't, so **without this every request from the deployed portal is blocked by the browser** (sign-in fails at the first call).

### What to add
In ona-api, add the portal's origin to `AllowedOrigins` in `src/utils/cors/allowedOrigins.ts` (this is already item "Production CORS" in `docs/ona-backlog.md`). Origins are `scheme://host` with no path and no trailing slash, for example `https://admin.ona.app`. Staging's API (`https://test.ona.app`) needs the staging portal's origin the same way.

**The addresses aren't decided yet** (hosting isn't chosen). Niel will say what they are; until then this stays open. If it's easier, read them from one environment variable (a comma-separated `ADMIN_ORIGINS`) instead of a code change per environment.

### What the portal sends
- `Authorization: Bearer …` and `Content-Type: application/json` on every request, so the preflight (`OPTIONS`) must allow those headers and the methods `GET, POST, PUT, PATCH, DELETE`.
- No cookies: tokens travel in headers, so `credentials` doesn't need to be enabled.
- Nothing else is read from the response except the body; no custom response headers need exposing.

### Check
From the deployed portal (or `curl -i -X OPTIONS https://<api>/api/v1/admin/stats -H "Origin: https://<portal address>" -H "Access-Control-Request-Method: GET" -H "Access-Control-Request-Headers: authorization"`), the response has `Access-Control-Allow-Origin: https://<portal address>` and allows `authorization`.


## 6. Names for who changed notices, maintenance and app versions (28 Nov 2026)
`AdminNoticeEntity`, `AdminMaintenanceEntity` and `AdminAppVersionEntity` carry `createdById` / `updatedById` / `changedById` only. The prototype says "turned on by Ife Adebayo" and "Changed 26 h ago · Ife Adebayo"; the portal can only say when. Please send a `changedBy` (or `updatedBy`) `{ id, name }` beside the id, the way the audit log's actor works, so the maintenance card and the version cards can say who.


## 7. Contact messages (29 Nov 2026): done in ona-api, used in the portal
`/admin/contact-messages` (list, one, PATCH status, DELETE). **Messages** screen built against it: inbox with status chips (New shows the unread count), topic, search, numbered pages; the open message in the address; Mark read, Mark done, Mark as new (with Undo) and Delete (confirm, `contact.deleted`). Text only, wedding link as copyable text, "Not emailed" and "Maybe spam" (score under 0.5) markers, unread badge on the sidebar. Nothing outstanding.

## 6 (update). Names for who changed things: done
ona-api sent `createdBy` / `updatedBy` (notices), `changedBy` (maintenance) and `updatedBy` (app versions), each `{ id, name }` or null. The maintenance card says "turned on 2 h ago by <name>" and the version cards "Changed 26 h ago · <name>"; a null name reads "an admin".


## 8. Read the "What was it?" comments from the reminder emails (16 Dec 2026): done, used in the portal

### Why
The last "bring them back" email offers "Something was confusing", and the web page then asks "What was it?" (up to 500 characters). `NudgeLog.detail` stores it, but no admin route returns it: `/admin/nudges/funnel` has counts only. These comments are the part that says what to fix.

### What to add
`GET /api/v1/admin/nudges/comments?lastDays=90&stage=a&page=1&limit=25` (admin only), newest first, only rows with a non-empty `detail`:

```jsonc
{
  "success": true,
  "statusCode": 200,
  "data": [
    { "id": "…", "stage": "b", "detail": "I couldn't find where to add the second event.", "answeredAt": "2026-12-16T09:12:00Z" }
  ],
  "pagination": { "total": 1, "limit": 25, "page": 1, "pageCount": 1, "hasNextPage": false }
}
```

- `lastDays`: 1 to 365, default 90, on `answeredAt`. `stage`: optional, `a` to `d`.
- `page` and `limit` as in §1.
- **No name, email, user id or wedding id.** The funnel is counts only, and reading a comment doesn't need to know who wrote it. Someone who wants a reply can reply to the email.
- `detail` is free text from the public: return it as plain text, unchanged.
- Declare the query parameters and the entity in the admin OpenAPI document.
- No audit entry for reading (no guest data).

### Check, please
- A comment can name people. It should go when the account is deleted or purged, and when a wedding's data is purged. `NudgeLog.user` cascades on delete; please confirm the purge paths cover `detail`, and say if they don't.

### What ona-admin does after this ships
A "Comments on “Something was confusing”" list under the answers table on **Bring them back**: stage, date in Lagos time, the text as text (never as markup or a link), the numbered pager, and an empty state.

### Tests
Only rows with a `detail` are listed; the stage and period filters; no identifying field in the response; a non-admin gets 403.
