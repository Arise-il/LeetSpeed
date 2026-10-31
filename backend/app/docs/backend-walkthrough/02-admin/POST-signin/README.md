# POST /admin/signin

[Admin journey](../README.md) · Next: [admin refresh](../POST-refresh/README.md)

Sources: [controller](../../../../src/admin/admin.controller.ts),
[AdminSigninDto](../../../../src/admin/dto/admin-signin.dto.ts),
[service](../../../../src/admin/admin.service.ts),
[constants/helpers](../../../../src/admin/admin-auth.constants.ts).

```http
POST /admin/signin
Content-Type: application/json

{"email":"admin@example.com","password":"your-existing-admin-password"}
```

## Execution tree

```text
AdminJwtGuard.canActivate(context)
  └─ @AdminPublic metadata is true → allow
      └─ AdminAuthorizationGuard.canActivate(context)
          └─ Same public metadata → allow
              └─ ValidationPipe → AdminSigninDto
                  ├─ Invalid/missing fields or extra properties → 400
                  └─ AdminController.signin(dto)
                      └─ AdminService.signin(dto)
                          └─ admin.findUnique(normalized email)
                              ├─ No admin → 401
                              └─ argon2.verify(passwordHash, password)
                                  ├─ False → 401
                                  └─ issueTokens(admin.id)
                                      └─ hashToken(refreshToken)
                                          └─ admin.updateMany({ id }, { hash })
                                              ├─ count !== 1 → 401
                                              └─ Return tokens → 200
```

`AdminSigninDto` requires an email and nonempty string password. It does not apply
signup's password-length policy. The service normalizes the email, looks in the
Admin table, and uses the same invalid-credentials message for an absent account
and a password mismatch.

## issueTokens(adminId), line by line

The helper uses `Promise.all()` to produce two independently signed credentials:

| Option | Access JWT | Refresh JWT |
| --- | --- | --- |
| payload.sub | adminId | adminId |
| payload.type | admin | admin-refresh |
| secret | JWT_ADMIN_SECRET | JWT_ADMIN_SECRET |
| algorithm | HS256 | HS256 |
| issuer | transcendence-admin | transcendence-admin |
| audience | transcendence-admin-api | transcendence-admin-refresh |
| jwtid | randomUUID() | another randomUUID() |
| expiresIn | 600 | 28800 |

`Promise.all()` resolves only after both signing calls succeed. It is not a database
transaction. Random IDs ensure successive admin issuances have different token
values even in the same second.

`getAdminJwtSecret()` reads the environment and throws at construction time if
the configured secret is missing/whitespace-only. `AdminService` stores it in a
private readonly field. Token secrets are configuration, not request parameters.

## hashToken() and saving the credential

`createHash('sha256').update(token).digest('hex')` returns a 64-character digest.
That digest becomes Admin.refreshTokenHash; the raw token is returned to the client.
Passwords continue to use Argon2.

`updateMany()` returns `{ count }`. The ID is unique, so this update can affect zero
or one row. A zero count handles an admin removed between password verification and
the update. The service only returns the credentials after the update succeeds.
Signing in again replaces the previous refresh verifier.

## HTTP result

`@HttpCode(200)` overrides POST's normal 201 response. `@Header('Cache-Control',
'no-store')` tells caches not to store the successful token response. Neither
decorator performs identity validation.

```json
{
  "accessToken":"<admin-access-JWT>",
  "refreshToken":"<admin-refresh-JWT>",
  "tokenType":"Bearer",
  "expiresIn":600,
  "refreshExpiresIn":28800
}
```

This endpoint never searches User for administrator credentials. Matching a User's
email/password is insufficient unless those credentials also belong to an Admin row.
