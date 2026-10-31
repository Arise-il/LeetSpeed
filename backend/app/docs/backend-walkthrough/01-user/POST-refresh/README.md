# POST /auth/refresh

[User journey](../README.md) · Compare: [admin refresh](../../02-admin/POST-refresh/README.md)

Sources: [controller](../../../../src/auth/auth.controller.ts) and
[AuthService.refresh](../../../../src/auth/auth.service.ts).

```http
POST /auth/refresh
Content-Type: application/json

{"refreshToken":"<user-refresh-JWT>"}
```

This endpoint has no access-token guard: it must remain usable after access expiry.
It authenticates the supplied refresh credential inside the service.

## Execution tree

```text
@Body('refreshToken') extracts a single field
  └─ AuthController.refresh(token) → AuthService.refresh(token)
      ├─ Missing/empty/non-string token → 401 "Refresh token required"
      └─ jwtService.verifyAsync(token, JWT_REFRESH_SECRET, ['HS256'])
          ├─ Bad signature, malformed, expired → 401
          └─ Check payload.type === 'refresh' and integer payload.sub
              ├─ Failed check → 401 "Invalid refresh token"
              └─ user.findUnique({ id: payload.sub })
                  ├─ Missing user or missing stored hash → 401
                  └─ argon2.verify(stored hash, supplied token)
                      ├─ False → 401 "Refresh token revoked"
                      └─ signAsync(new access token, 15s) → 201
```

There is no refresh DTO on this user handler. The global ValidationPipe does not
apply admin-style body-field validation to this primitive string argument. The
service's manual check handles the token value, and extra body fields are not
rejected by an AdminRefreshDto on this route.

JWT signature/expiry verification and stored-hash verification answer different
questions: was this credential validly issued, and is it still the credential the
account recognizes? A valid signed JWT whose stored verifier was replaced is denied.

The inline TypeScript type for `payload` is not runtime validation. The explicit
checks require a refresh type and integer subject; they do not require a positive
safe integer, issuer, or audience as the admin helpers do.

## Actual result

```json
{"accessToken":"<new-user-access-JWT>","tokenType":"Bearer"}
```

HTTP status is 201 because this POST handler has no status override. The new access
token lasts **15 seconds**, as written in AuthService; initial signin access lasts
10 minutes. No new refresh token is issued, no hash is changed, and the existing
refresh JWT retains its original one-day expiry.

The same refresh token can be reused until expiry or replacement. There is no
rotation or reuse detection on this user route. After the User row is deleted,
refresh fails at the account lookup even if the refresh JWT has time remaining.
