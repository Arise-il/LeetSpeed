# The normal user journey

[Main guide](../README.md)

Read these routes in order:

1. [POST /auth/signup](POST-signup/README.md): validate input and create an account.
2. [POST /auth/signin](POST-signin/README.md): verify the password and issue tokens.
3. [GET /auth/test](GET-test/README.md): understand how a JWT guard accepts/rejects a request.
4. [GET /users](GET-users/README.md): query protected data through a service.
5. [POST /auth/refresh](POST-refresh/README.md): obtain a replacement access JWT.

Sources: [AuthController](../../../src/auth/auth.controller.ts),
[AuthService](../../../src/auth/auth.service.ts), and
[AuthModule](../../../src/auth/auth.module.ts).

Signup does not log the user in: it returns account information, not tokens. The
next step is signin. The signup DTO accepts email and password; there is no role
field and signup never writes an Admin record.

The user flow is older than the admin flow. The guide preserves the actual user
behavior, including its 15-second refreshed access token and non-rotating refresh
token. These differences are not caused by Nest or Prisma; they are explicit choices
in AuthService that could be changed later.
