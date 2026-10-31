# Admin authentication and authorization

The existing Admin table remains the source of administrative permissions. User
and Admin IDs can overlap; a normal user token never grants admin rights.

## Request flow

`AdminController` applies both guards at controller level, so new operations on
that controller are protected automatically:

1. `AdminJwtGuard` invokes `AdminJwtStrategy`. Passport verifies the bearer JWT's
   HS256 signature, issuer, audience, and expiry. The strategy checks the admin
   access-token type and subject, then attaches an admin principal to the request.
2. `AdminAuthorizationGuard` requires that principal and checks the Admin table on
   every protected request. Removing an administrator therefore removes their
   permission even if their access token has not expired.
3. The controller calls the operation, such as deleting a user.

Only signin and refresh have `@AdminPublic()`. Refresh is public to the access-token
guards because it must work after access expiry; the service independently verifies
the refresh credential. Never put that decorator on an administrative operation.

To protect another controller, import AdminModule into its module and apply
`@UseGuards(AdminJwtGuard, AdminAuthorizationGuard)` in that order. Guards protect
HTTP entry points; direct internal calls to AdminService are trusted application code.

## Endpoints

### POST /admin/signin

```json
{ "email": "admin@example.com", "password": "your-password" }
```

Signin and successful refresh both return:

```json
{
  "accessToken": "<JWT>",
  "refreshToken": "<JWT>",
  "tokenType": "Bearer",
  "expiresIn": 600,
  "refreshExpiresIn": 28800
}
```

### POST /admin/refresh

```json
{ "refreshToken": "<latest-admin-refresh-token>" }
```

Save both replacement tokens after a successful refresh. The old refresh token is
invalidated by an atomic database compare-and-replace. Only one concurrent request
using the same refresh token can succeed. Coordinate refresh calls on the client.

Each newly issued access token lasts 10 minutes and each newly issued refresh token
lasts 8 hours. This is a rolling refresh lifetime, not an 8-hour absolute login limit.

### DELETE /admin/deleteuser/:id

Send `Authorization: Bearer <admin-access-token>`. Missing, invalid, expired, normal
user, or refresh tokens receive 401. A valid admin token whose administrator no
longer exists receives 403. An authorized request for a missing user receives 404.

## Storage and configuration

- Uses the existing `JWT_ADMIN_SECRET`; keep it strong and distinct from user JWT
  secrets. Access and refresh tokens have different audiences and token types,
  which the corresponding verifier enforces. The app fails at startup if the admin
  secret is missing. No secrets are included in this documentation.
- Passwords remain Argon2 hashes. Refresh JWTs include a random jti; only their
  SHA-256 digest is persisted in Admin.refreshTokenHash.
- There is one active refresh credential per administrator. Signing in again
  replaces it; previously issued access tokens retain their 10-minute lifetime.
- Consumed refresh tokens are rejected, but no token-family history is maintained
  and reuse does not revoke the latest token. This implementation adds neither
  multi-device sessions nor a logout endpoint.
- Tokens are returned in JSON to match the existing API. Browser cookie storage
  and its CSRF policy are separate integration work.
- Existing admin access tokens from before this change lack the required claims;
  administrators must sign in again after deploying it.

Apply the additive migration before running the new client against your database:

```sh
./node_modules/.bin/prisma migrate deploy
./node_modules/.bin/prisma generate
```

The added migration only adds the nullable Admin.refreshTokenHash column. Review
any other pending migrations before deploying to a shared database.

## Verification

```sh
./node_modules/.bin/vitest run src/admin/admin-auth.spec.ts
./node_modules/.bin/tsc --noEmit --incremental false -p tsconfig.json
npm run lint
```

The HTTP tests run the real Nest controller, guards, JWT verification, DTO validation,
and service with mocked database operations. They cover token lifetimes, permission
boundaries, refresh rotation, and concurrent refresh rejection. They do not apply
the migration to PostgreSQL. The Vitest transform emits decorator metadata so Nest
can validate DTOs in tests just as it does in the compiled application.
