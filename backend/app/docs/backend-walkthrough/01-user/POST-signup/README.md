# POST /auth/signup

[User journey](../README.md) · Next: [POST signin](../POST-signin/README.md)

Purpose: create a normal User account. Authentication is not required.

Sources: [controller](../../../../src/auth/auth.controller.ts),
[SignupDto](../../../../src/auth/dto/signup.dto.ts),
[service](../../../../src/auth/auth.service.ts).

```http
POST /auth/signup
Content-Type: application/json

{"email":"learner@example.com","password":"learning-password-123"}
```

## Execution tree

```text
@Controller('auth') + @Post('signup') select the handler
  └─ No guard on this route
      └─ Global ValidationPipe applies SignupDto
          ├─ Invalid email → 400
          ├─ Password not a string / shorter than 8 / longer than 128 → 400
          ├─ Missing required fields or extra field such as role → 400
          └─ Valid DTO → AuthController.signup(dto)
              └─ AuthService.signup(dto)
                  ├─ argon2.hash(password)
                  └─ prisma.user.create(...)
                      ├─ Duplicate unique email, P2002 → 409
                      ├─ Other error → propagated
                      └─ Created User → selected fields → 201
```

## Each method and check

`@Body()` supplies the body. The `SignupDto` class and its decorators let the global
pipe perform runtime validation. The controller's `signup()` delegates to the service
and returns its Promise; Nest waits for the result.

`AuthService.signup()` first calls `argon2.hash(dto.password)`. The password is
hashed before the insert; it is never stored in the passwordHash column as plaintext.

Inside the try block, `prisma.user.create()` receives:

- `data`: normalized `dto.email.trim().toLowerCase()` and the password hash.
- `select`: only id, email, and createdAt should be returned.

DTO validation happens before the service's trimming. Surrounding whitespace in
an email may therefore be rejected before normalization runs. `transform: true`
does not itself trim email addresses.

There is no separate "email exists" query. The unique database constraint is the
authority, including when two signup requests race. The catch block tests both
`error instanceof Prisma.PrismaClientKnownRequestError` and `error.code === 'P2002'`,
then throws `ConflictException('Email already registered')`. Other errors are rethrown.

## Result and database effect

Example response, HTTP 201:

```json
{"id":42,"email":"learner@example.com","createdAt":"2026-10-30T12:00:00.000Z"}
```

The ID/time are illustrative. One User row is inserted; createdAt and updatedAt
are populated, and refreshTokenHash starts null. No Admin row is created. No access
or refresh token is returned, and the password hash is excluded by `select`.

There is no `@HttpCode()` override, so Nest uses its default POST success status,
201. Email-format validation does not prove ownership of the mailbox; there is no
email-verification flow in this method.
