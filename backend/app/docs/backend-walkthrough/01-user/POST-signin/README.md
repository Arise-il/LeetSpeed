# POST /auth/signin

[User journey](../README.md) · Next: [GET test](../GET-test/README.md)

Purpose: exchange a valid user's email/password for credentials. This route is public.

Sources: [controller](../../../../src/auth/auth.controller.ts),
[SigninDto](../../../../src/auth/dto/signin.dto.ts),
[AuthService.signin/saveRefreshToken](../../../../src/auth/auth.service.ts).

```http
POST /auth/signin
Content-Type: application/json

{"email":"learner@example.com","password":"learning-password-123"}
```

## Execution tree

```text
Global ValidationPipe → SigninDto
  ├─ Email invalid, password not a nonempty string, extra fields → 400
  └─ AuthController.signin(dto)
      └─ AuthService.signin(dto)
          └─ user.findUnique(normalized email)
              ├─ No user → 401 "Invalid email or password"
              └─ argon2.verify(user.passwordHash, dto.password)
                  ├─ False → same 401 message
                  └─ True
                      ├─ signAsync(user access JWT, 10m)
                      ├─ signAsync(user refresh JWT, 1d)
                      ├─ saveRefreshToken(user.id, refreshToken)
                      │   ├─ argon2.hash(refreshToken)
                      │   └─ user.update(refreshTokenHash)
                      └─ Return both tokens → 201
```

`@IsNotEmpty()` on the signin password means it is not empty; signup's 8–128 length
policy is not repeated here. `findUnique()` returns a record or null. `if (!user)`
stops before password verification when the account is absent.

The same public error message is used for an unknown email and a wrong password.
That does not guarantee identical response timing: only an existing account reaches
Argon2 verification. Unexpected errors, such as a malformed stored hash or database
failure, are not caught as normal credential failures here.

## Issuing the JWTs

The access JWT contains `sub: user.id`, `email`, and `type: 'access'`. It uses
JWT_ACCESS_SECRET and `expiresIn: '10m'`. The refresh JWT contains `sub` and
`type: 'refresh'`, uses JWT_REFRESH_SECRET, and expires in one day. The JWT library
adds timing claims. This user flow does not explicitly set issuer, audience, or jti.

`saveRefreshToken()` is a private service helper, not an HTTP endpoint. It hashes
the refresh JWT using Argon2 and updates the existing User row. An update failure
prevents signin from returning tokens successfully.

There is only one stored verifier. A later signin overwrites it. Because this user
flow has no random jti, identical claims signed within the same second can produce
the same JWT; a new signin does not guarantee a distinct token value.

Example response shape, HTTP 201:

```json
{
  "accessToken":"<user-access-JWT>",
  "tokenType":"Bearer",
  "refreshToken":"<user-refresh-JWT>"
}
```

The next protected request sends the access token in the Authorization header. Do
not send the password again, and do not send the refresh token to GET `/auth/test`.
