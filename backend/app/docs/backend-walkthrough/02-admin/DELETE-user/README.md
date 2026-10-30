# DELETE /admin/deleteuser/:id

[Admin journey](../README.md) · Next: [complete example](../../03-complete-example/README.md)

This is the complete path from receiving the request to deleting a User row.
Sources: [controller](../../../../src/admin/admin.controller.ts),
[authentication guard](../../../../src/admin/admin-jwt.guard.ts),
[strategy](../../../../src/admin/admin-jwt.strategy.ts),
[authorization guard](../../../../src/admin/admin-authorization.guard.ts),
[service](../../../../src/admin/admin.service.ts).

```http
DELETE /admin/deleteuser/42
Authorization: Bearer <admin-access-JWT>
```

The token's subject identifies the administrator doing the operation. URL parameter
42 identifies the normal user to remove. Neither the caller's JSON body nor this
target ID supplies administrative permissions.

## Full decision tree

```text
Nest selects AdminController.deleteUser
  └─ AdminJwtGuard.canActivate(context)
      ├─ Public metadata? Absent on this handler → continue checking
      └─ super.canActivate(context) → Passport 'admin-jwt'
          ├─ Missing Bearer token → 401
          ├─ Invalid signature / disallowed algorithm → 401
          ├─ Wrong issuer / access audience → 401
          ├─ Expired token → 401
          └─ AdminJwtStrategy.validate(payload)
              ├─ Wrong type, invalid sub, missing/invalid jti or exp → 401
              └─ Return { adminId: payload.sub, role: 'ADMIN' }
                  └─ Passport guard assigns request.user
                      └─ AdminAuthorizationGuard.canActivate(context)
                          ├─ Public metadata? Absent → continue checking
                          ├─ Missing admin role or invalid adminId → 403
                          └─ prisma.admin.findUnique({ id: adminId })
                              ├─ No Admin row → 403
                              └─ Allow
                                  └─ @Param('id', ParseIntPipe)
                                      ├─ Target cannot be parsed as integer → 400
                                      └─ Controller.deleteUser(targetId)
                                          └─ AdminService.deleteUser(targetId)
                                              └─ prisma.user.delete(...)
                                                  ├─ P2025 → 404
                                                  ├─ Other database error → propagated
                                                  └─ Return selected deleted user → 200
```

## 1. Authentication: AdminJwtGuard

`@UseGuards(AdminJwtGuard, AdminAuthorizationGuard)` is on the controller class.
Nest runs them in this order before parameter validation and before the handler.

The first guard reads handler metadata using `Reflector.get()` and
`context.getHandler()`. Deletion has no `@AdminPublic()`, so it delegates to the
parent guard via `super.canActivate(context)`.

The parent `AuthGuard('admin-jwt')` calls Passport using that strategy name. This
is why AdminModule must register AdminJwtStrategy as a provider: constructing the
strategy registers it with Passport.

## 2. Cryptographic and application checks: AdminJwtStrategy

`ExtractJwt.fromAuthHeaderAsBearerToken()` reads the Authorization header. The
strategy's options enforce HS256, JWT_ADMIN_SECRET, issuer `transcendence-admin`,
audience `transcendence-admin-api`, and expiry verification.

After that, `validate(payload)` calls `isAdminTokenPayload(payload, 'admin')`. It
requires the admin access type, a positive safe-integer numeric subject, nonempty
string jti, and positive safe-integer exp. The library already checked expiration;
the helper additionally requires the claim to be present and well-formed.

The result `{ adminId: payload.sub, role: 'ADMIN' }` is the principal. The Passport
guard attaches it to `request.user`. It is not copied from the HTTP body.

A normal-user JWT is rejected. Even if a normal-user token were signed with the
admin secret by configuration mistake, its normal claims would fail the admin
issuer/audience/type requirements. An admin refresh token has the wrong audience
and type for this operation. Changing its payload invalidates the signature.

## 3. Authorization: AdminAuthorizationGuard

`context.switchToHttp().getRequest()` obtains the current request. The guard checks
that request.user has role ADMIN and a positive safe-integer adminId, then queries:

```ts
prisma.admin.findUnique({
  where: { id: user.adminId },
  select: { id: true },
});
```

Only existence is needed, so only id is selected. A deleted administrator receives
403 even if the access JWT has not expired. A database outage is not "admin absent";
its error propagates instead of producing a successful authorization result.

The guard returns true only after these checks. There is no granular permission
table: every current Admin is allowed to use this protected delete operation.

## 4. Parse the target, then call the service

URL path values arrive as strings. `@Param('id', ParseIntPipe)` converts the target
into an integer or rejects it. It does not prove that the target exists, require a
positive number, or perform admin authorization. A parsed negative ID will normally
reach the database and produce 404 if no such user exists. It also is not a complete
database-integer-range policy for arbitrarily large input.

The controller calls `this.adminService.deleteUser(id)`. The service uses
`prisma.user.delete({ where: { id }, select: { id: true, email: true } })`. This deletes
from User, not Admin, and returns only the selected fields of the deleted row.

If Prisma throws P2025, the catch block translates it into
`NotFoundException('User not found')`. Other errors are rethrown. This code does
not expose a route that deletes administrators.

## Success and effects afterward

HTTP 200:

```json
{
  "message":"User deleted successfully",
  "user":{"id":42,"email":"learner@example.com"}
}
```

The whole User row, including its stored password/refresh hashes, is removed.
The current schema has no related game/session tables to clean up. User refresh
subsequently fails because the account lookup returns null.

An already-issued user access JWT may still pass GET `/auth/test` or `/users`
until expiry because the user guard does not query User. Removing database data
does not erase tokens held by clients.

## Expected outcomes to predict

| Request | Outcome |
| --- | --- |
| No token, valid target ID | 401 |
| Normal user access token | 401 |
| Admin refresh token used as Bearer credential | 401 |
| Expired/malformed/tampered admin access token | 401 |
| Valid access JWT for a removed admin | 403 |
| Authorized admin, target `abc` | 400 |
| No token, target `abc` | 401: guard fails before ParseIntPipe |
| Authorized admin, missing User ID | 404 |
| Authorized admin, existing User ID | 200 and deletion |

This is a check at the HTTP boundary. Calling AdminService.deleteUser directly from
other server code bypasses these guards; that internal caller must be trusted.
