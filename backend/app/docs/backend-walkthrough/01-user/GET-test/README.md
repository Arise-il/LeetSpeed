# GET /auth/test

[User journey](../README.md) · Next: [GET users](../GET-users/README.md)

Sources: [controller](../../../../src/auth/auth.controller.ts),
[JwtGuard](../../../../src/auth/Auth-jwt.guard.ts),
[JwtStrategy](../../../../src/auth/Auth-jwt.strategy.ts).

```http
GET /auth/test
Authorization: Bearer <user-access-JWT>
```

## Execution tree

```text
@Controller('auth') + @Get('test')
  └─ @UseGuards(JwtGuard)
      └─ inherited AuthGuard('jwt').canActivate(context)
          └─ Passport selects the registered 'jwt' strategy
              ├─ No Bearer token → 401
              └─ Verify with JWT_ACCESS_SECRET
                  ├─ Invalid signature / expired token → 401
                  └─ JwtStrategy.validate(payload)
                      └─ Return { userId: sub, email }
                          └─ Guard assigns request.user and succeeds
                              └─ AuthController.test() → "hello world!", 200
```

The JwtGuard class looks empty because it inherits its behavior from
`AuthGuard('jwt')`. The strategy constructor configures the extractor, secret, and
`ignoreExpiration: false`. The library verifies expiration when present; your user
strategy does not itself require an exp claim to exist. Tokens issued by your signin
and refresh functions do include exp.

The `validate()` method does not re-check the password. It receives the verified
JWT payload and returns the identity object that Passport attaches to the request.
The generic/type annotations in this method are not runtime claim validation.

This route has no body DTO and no database query. The current user strategy does
not check payload.type, positive/safe subject shape, issuer/audience, or whether
the User still exists. Algorithm selection is left to the verification library's
key-based defaults instead of an explicit application allowlist.

Consequently, deleting a User row does not immediately stop this route accepting
their unexpired access JWT. This is different from the admin authorization guard,
which checks the Admin table on every protected operation.

Success returns the plain string `hello world!`, not a user object. The route is
useful for understanding whether the authentication pipeline succeeded.
