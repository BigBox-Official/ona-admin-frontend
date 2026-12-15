# API changes, 7 December 2026 (breaking)

From ona-api (DESIGN-SYNC item 23). It ships together with the new backend. **Regenerate the SDK from `admin-api-docs` first.**

- `POST /admin/auth/sign-in` takes `{ email, password }`; `identifier` is gone and phone numbers don't sign in. Label the field "Email".
- The failure message is now "That email and password don't match an admin account."
- Making someone an admin needs an **email** (`409 ADMIN_NEEDS_CONTACT`, same code).
- Account detail: identities are `apple`, `google` or `email`; session methods `email`, `apple`, `google`, `admin_password`. No phone sign-in. The account's `phone` is an unverified contact and no longer unique, so don't treat it as identifying someone.
- New audit action `member_reinvited` (`meta.memberId`, `newMemberId`, `removedUserId`). A wedding's `members[]` can now hold a removed row and a new one for the same person.
- `npm run admin:set-password -- <account id or email>`.
