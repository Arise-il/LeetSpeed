# POST /admin/refresh

[Admin journey](../README.md) · Next: [DELETE user](../DELETE-user/README.md)

Sources: [controller](../../../../src/admin/admin.controller.ts),
[AdminRefreshDto](../../../../src/admin/dto/admin-refresh.dto.ts),
[service](../../../../src/admin/admin.service.ts),
[isAdminTokenPayload](../../../../src/admin/admin-auth.constants.ts).

```http
POST /admin/refresh
Content-Type: application/json

{"refreshToken":"<latest-admin-refresh-JWT>"}
```

## Execution tree

```text
Both controller-level guards see @AdminPublic and allow
  └─ ValidationPipe applies AdminRefreshDto
      ├─ Missing/non-string/empty/>4096 characters/extra fields → 400
      └─ AdminController.refresh(dto) → AdminService.refresh(dto.refreshToken)
          ├─ Defensive string/nonempty/length check fails → 401
          └─ jwtService.verifyAsync(...)
              ├─ Signature/HS256/issuer/refresh-audience/expiry failure → 401
              └─ isAdminTokenPayload(payload, 'admin-refresh')
                  ├─ Shape/type check fails → 401
                  └─ issueTokens(payload.sub)
                      └─ Atomic update matching admin ID AND old token hash
                          ├─ count !== 1 → 401, no credentials returned
                          └─ Store replacement hash → return both JWTs, 200
```

Unlike user refresh, this handler takes a DTO via `@Body()`. This is why malformed
bodies normally fail with 400 before the service's defensive 401 check. That service
check still matters if another backend function invokes refresh directly.

`@AdminPublic()` allows the request to reach refresh without a valid access token.
It does not make a missing or invalid refresh credential acceptable.

## Cryptographic verification and payload validation

`verifyAsync()` uses JWT_ADMIN_SECRET, allows only HS256, requires issuer
`transcendence-admin`, requires audience `transcendence-admin-refresh`, and verifies
expiry when present. Its thrown verification errors become
`UnauthorizedException('Invalid or expired admin refresh token')`.

`isAdminTokenPayload()` then requires:

1. A non-null object.
2. `type` exactly `admin-refresh`.
3. A numeric, safe integer `sub` greater than zero.
4. A nonempty string `jti`.
5. A numeric, positive safe integer `exp`.

The helper requires exp to exist; it does not compare the clock itself. Expiry
verification was performed by the JWT library. The type predicate lets TypeScript
use the validated payload afterward.

## Rotation and simultaneous requests

The code generates a potential replacement pair, then updates the database with:

```ts
where: { id: payload.sub, refreshTokenHash: hashToken(oldToken) }
data:  { refreshTokenHash: hashToken(newToken) }
```

Both conditions must match the same row. PostgreSQL performs one atomic UPDATE;
there is no separate hash-read followed by an unconditional write.

```text
Stored hash = H(R1)
  ├─ Request A presents R1 → changes H(R1) to H(R2) → count 1 → 200
  └─ Request B presents R1 → H(R1) no longer matches → count 0 → 401
```

Which request wins is timing-dependent. A losing request never returns the pair it
generated. The ID condition also ensures a deleted/nonexistent admin cannot refresh.

Success has the same response shape as admin signin, with access lifetime 600 and
refresh lifetime 28800. Both replacement tokens must be saved by the client. Each
refresh starts another 8-hour refresh lifetime; there is no absolute session limit.

Old tokens are rejected, but this one-hash design cannot retain a full reuse history
and does not revoke the newest credential when an old credential is submitted.
Previously issued access JWTs remain usable until expiry while the Admin row exists.
