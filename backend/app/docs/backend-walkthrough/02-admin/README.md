# The administrator journey

[Main guide](../README.md)

1. [POST /admin/signin](POST-signin/README.md): verify administrator credentials.
2. [POST /admin/refresh](POST-refresh/README.md): rotate an admin refresh credential.
3. [DELETE /admin/deleteuser/:id](DELETE-user/README.md): authenticate, authorize,
   validate the target, and delete a normal user.

Sources: [AdminModule](../../../src/admin/admin.module.ts),
[AdminController](../../../src/admin/admin.controller.ts),
[AdminService](../../../src/admin/admin.service.ts).

The current schema uses a separate Admin table. User signup cannot create an
administrator, and adding `role: "ADMIN"` to a signup/signin body does not grant
permissions. A trusted process must provision Admin credentials with an Argon2
password hash; no admin-signup endpoint is implemented here.

The controller has:

```ts
@Controller('admin')
@UseGuards(AdminJwtGuard, AdminAuthorizationGuard)
```

The first guard authenticates an admin access JWT. The second authorizes the
principal using the current Admin table. All handlers in this controller inherit
both guards, including future handlers, unless explicitly marked public.

Only signin and refresh have `@AdminPublic()`. Both guards recognize this metadata
and return true early. The service then verifies the credentials for that route:
email/password for signin, or the refresh JWT and stored hash for refresh.

Importing AdminModule does not automatically guard all routes in another controller.
To protect that controller or a handler, apply the exported guards in the same
order. Direct calls to a service from other backend code do not run HTTP guards.

Admin tokens use JWT_ADMIN_SECRET, a fixed issuer, distinct audiences for access
and refresh, and distinct token types. Access lasts 600 seconds and refresh lasts
28,800 seconds. There is one active refresh hash per admin; this is not a multi-device
session system.
