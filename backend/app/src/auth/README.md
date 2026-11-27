# Authentication

This module handles signup, signin, refresh, and logout. Passwords and refresh
tokens are stored as Argon2 hashes. JWTs are sent through HTTP-only cookies,
never in JSON responses.

## Files

| File                 | Purpose                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| `auth.controller.ts` | Defines the HTTP routes, reads and writes cookies, and returns success messages.                          |
| `auth.service.ts`    | Creates accounts, verifies passwords, signs and verifies JWTs, and manages refresh hashes through Prisma. |
| `auth.module.ts`     | Registers the controller and service and imports `JwtModule`, configuration, and Prisma.                  |
| `auth.guard.ts`      | Empty, unregistered placeholder for future route protection.                                              |
| `dto/signin.dto.ts`  | Contains `SigninDto` and `SignupDto` for validating and normalizing request bodies.                       |
| `dto/empty.dto.ts`   | Reserved for future use; refresh and logout do not need body DTOs.                                        |
| `README.md`          | Explains the module and how to use it.                                                                    |

## Endpoints

| Method | Path            | Input                              | Success                      |
| ------ | --------------- | ---------------------------------- | ---------------------------- |
| POST   | `/auth/signup`  | JSON username, email, and password | `201`; creates an account    |
| POST   | `/auth/signin`  | JSON email and password            | `200`; sets both cookies     |
| POST   | `/auth/refresh` | `refresh_token` cookie             | `200`; replaces both cookies |
| POST   | `/auth/logout`  | Optional `refresh_token` cookie    | `200`; clears both cookies   |

These routes are excluded from the global `/api` prefix to match the refresh
cookie's `/auth` path. Refresh and logout need no request body.

Each successful response contains only a message:

```json
{"message":"Account created successfully. Please sign in."}
{"message":"Signed in successfully"}
{"message":"Session refreshed successfully"}
{"message":"Signed out successfully"}
```

Each line above is a separate response, in the same order as the endpoint table.

### Signup

The DTO trims the username and normalizes email with `trim().toLowerCase()`.
Usernames must contain 3–30 characters, emails must be valid and at most 254
characters, and new passwords must contain 8–1024 characters. Extra fields,
such as `role` or `userId`, are rejected by the global validation pipe.

The service hashes the password with Argon2 and creates a `User`. Prisma supplies
the default role, account status, and rating. Unique database constraints reject
duplicate emails or usernames, including concurrent signup attempts, with `409`.
Signup sets no cookies: call signin after creating the account.

### Signin

The service normalizes the email, loads the user, and checks the password with
`argon2.verify()`. Missing accounts, accounts without a password, and incorrect
passwords return `401`. Suspended or banned accounts return `403`.

A successful signin creates two HS256 JWTs:

- **Access token:** `sub` (user ID), `email`, and `type: 'access'`; expires in
  10 minutes.
- **Refresh token:** `sub` and `type: 'refresh'`; expires in 1 day. A random `jti`
  makes refresh tokens different even when issued in the same second.

Both tokens include issue and expiry timestamps. The refresh token is hashed
with Argon2 and saved in `User.refreshTokenHash`. The controller receives the
tokens from the service and sets cookies. The database supports one refresh
session per account, so a new signin replaces the previous refresh session.
Existing database emails must match the normalized lowercase format.

### Refresh

The service verifies the refresh JWT using `JwtService.verifyAsync()`, the
refresh secret, and `algorithms: ['HS256']`. It checks the token type and requires
`sub` to be a positive safe integer. It then loads the user, verifies the token
against the stored Argon2 hash, and checks that the account is active.

New tokens and a new hash are generated. A conditional Prisma `updateMany()`
replaces the hash only if it still matches the hash originally read. If another
request has already changed it, the update affects zero rows and returns `401`.
This prevents two concurrent requests from rotating the same session.

Old tokens are rejected without revoking a newer session. Failed refresh
requests do not clear cookies, so they cannot erase cookies set by a successful
concurrent request. The frontend should send only one refresh request at a time.

### Logout

The service verifies the refresh JWT and compares it with the stored hash.
A conditional update clears that hash only if the session has not changed.
An old or unrelated token cannot revoke a newer session.

Missing, expired, malformed, or stale cookies still produce a successful logout
response. Both cookies are cleared using their original paths and security
attributes. Database failures return an error. Logout does not fall back to an
access token to identify the session.

## Cookies and configuration

| Cookie          | Path    | Lifetime   |
| --------------- | ------- | ---------- |
| `access_token`  | `/`     | 10 minutes |
| `refresh_token` | `/auth` | 1 day      |

Both cookies use `HttpOnly`, `SameSite=Lax`, and `Secure` when
`NODE_ENV=production`. Production therefore requires HTTPS. This configuration
assumes a same-site frontend and backend. Browser requests should use
`credentials: 'include'`; JavaScript does not need to read or store the tokens.

| Variable             | Purpose                                                                    |
| -------------------- | -------------------------------------------------------------------------- |
| `JWT_ACCESS_SECRET`  | Strong random secret for signing access tokens.                            |
| `JWT_REFRESH_SECRET` | A different strong random secret for signing and verifying refresh tokens. |
| `NODE_ENV`           | Enables Secure cookies when set to `production`.                           |
| `CORS_ORIGIN`        | Exact frontend origin, with no trailing slash, for credentialed CORS.      |
| `DATABASE_URL`       | PostgreSQL connection used by Prisma.                                      |

The app still requires the other configuration listed in
[`.env.example`](../../.env.example). Secrets are read through `ConfigService`.
Token lifetimes are fixed in the service; JWT TTL environment variables are not
used. No database schema changes are required.

`cookie-parser` is registered once in `src/configure-app.ts`. The same setup
provides the existing global validation pipe, error filter, and CORS configuration.

## Errors

Errors use the shared format:

```json
{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Invalid email or password"
  }
}
```

| Status | Code                    | Meaning                                                                           |
| ------ | ----------------------- | --------------------------------------------------------------------------------- |
| `400`  | `VALIDATION_ERROR`      | Invalid signup/signin fields or extra body properties.                            |
| `401`  | `UNAUTHENTICATED`       | Invalid credentials, invalid refresh token, or a session changed during rotation. |
| `403`  | `FORBIDDEN`             | Suspended or banned account during signin or refresh.                             |
| `409`  | `CONFLICT`              | Email or username already exists.                                                 |
| `500`  | `INTERNAL_SERVER_ERROR` | Unexpected failure, such as a database outage.                                    |

## Swagger and route protection

Swagger remains enabled for the application at `/docs`, with its JSON schema at
`/docs-json`. The auth folder contains no Swagger imports or decorators. Its
routes can still appear through automatic route discovery; this README explains
the request fields and cookie behavior.

`auth.guard.ts` is intentionally a placeholder, so there is no global auth guard
protecting routes yet. `GET /api/user` is currently absent and is deferred until
route protection is implemented. `/api` and `/health` remain available.

CSRF protection and login rate limiting still need to be added before production.
SameSite cookies and CORS do not replace CSRF protection. Logout revokes refresh
capability; a copied access token remains valid until its expiry.

## Try it

Start the database and API using the project's existing instructions. These
commands create an account, sign in, refresh, and log out using one cookie jar:

```bash
curl -i -H 'Content-Type: application/json' \
  -d '{"username":"new-racer","email":"new@example.test","password":"your-password"}' \
  http://localhost:3000/auth/signup

curl -i -c /tmp/auth-cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{"email":"new@example.test","password":"your-password"}' \
  http://localhost:3000/auth/signin

curl -i -X POST -b /tmp/auth-cookies.txt -c /tmp/auth-cookies.txt \
  http://localhost:3000/auth/refresh

curl -i -X POST -b /tmp/auth-cookies.txt -c /tmp/auth-cookies.txt \
  http://localhost:3000/auth/logout
```

Repeating signup with the same account returns `409`; use signin instead.
Postman can use the same URLs and its cookie jar. Send JSON for signup and signin;
refresh and logout need no body.

## Checks

```bash
npm run build
npm run lint
npm test
npm run test:e2e
```

The existing HTTP tests cover signup, duplicates, validation, cookies, JWTs,
refresh rotation, and conditional logout. They use real Argon2 and JWT operations
with an in-memory Prisma substitute, so they do not verify live PostgreSQL.
