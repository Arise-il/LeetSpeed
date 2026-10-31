# Passwords, JWTs, refresh tokens, and guards

[Foundations](../README.md) · [Main guide](../../README.md)

Authentication identifies the caller. Authorization decides whether that caller
may perform this operation. User 42 signing in successfully does not grant them
the right to delete User 43.

## Password hashing versus token signing

`argon2.hash(password)` creates a salted password verifier. The stored hash includes
the parameters needed for verification. `argon2.verify(storedHash, input)` checks
a candidate password; it does not decrypt the original password. Hashing the same
password again normally gives a different encoded value because of the salt.

`jwtService.signAsync(payload, options)` creates a signed JWT:

```text
base64url(header).base64url(payload).signature
```

Base64url is encoding. The payload of these signed JWTs is readable by whoever has
the token. The HS256 signature detects modification using a secret shared by the
signer/verifier. The server's signing secret is never sent as a JWT claim.

`verifyAsync()` verifies a token using configured rules. Decoding a payload without
verification does not establish who sent it. A Bearer token is a credential: whoever
holds a valid token can present it without also entering the password.

## Claims and options in your code

| Name | Meaning |
| --- | --- |
| `sub` | Account ID; your services encode it as a number |
| `email` | Included in user access JWTs; not needed by admin authorization |
| `type` | Application-defined purpose: access, refresh, admin, or admin-refresh |
| `iat` | Issued-at time, normally added by the JWT library |
| `exp` | Expiration time in epoch seconds, derived from expiresIn |
| `iss` / signing option `issuer` | Who issued the token |
| `aud` / signing option `audience` | Which recipient/use the token targets |
| `jti` / signing option `jwtid` | Token identifier; admin tokens use randomUUID() |
| `algorithm` | Signing algorithm; admin issuance explicitly chooses HS256 |
| `algorithms` | Allowed algorithms during verification |

User tokens use JWT_ACCESS_SECRET and JWT_REFRESH_SECRET. Admin tokens use
JWT_ADMIN_SECRET, with separate access/refresh audiences and types. The admin access
verifier will reject an admin refresh JWT despite their common signing secret.
Use distinct strong secrets for the user and admin flows.

## Two token purposes

An access token authorizes requests such as GET `/users` or admin deletion after
the relevant guards pass. A refresh token is sent to the corresponding refresh
endpoint to obtain another access token. A refresh token cannot substitute for an
admin access token on DELETE.

Tokens alone do not prove a database account still exists. Your user strategy
checks the JWT and returns a principal without a User lookup. Your admin
authorization guard performs an Admin lookup on each protected operation.

## Where req.user comes from

```text
@UseGuards(JwtGuard)
  → AuthGuard('jwt')
      → registered JwtStrategy
          → extract Bearer token
          → verify signature / configured claims
          → validate(payload)
              → return a principal object
      → Passport's Nest guard assigns principal to request.user
```

The admin variant uses the name `admin-jwt`. The names must match between
`AuthGuard('admin-jwt')` and `PassportStrategy(Strategy, 'admin-jwt')`.
The strategy's `validate()` receives an already cryptographically verified payload;
its purpose is additional application validation and building the principal.

Your principal shapes are:

```ts
// User strategy
{ userId: payload.sub, email: payload.email }

// Admin strategy
{ adminId: payload.sub, role: 'ADMIN' }
```

The admin role here is assigned by trusted server code after verifying an admin
access token. It is not a role column in the current schema and not taken from JSON
submitted by the caller. The separate authorization guard also verifies the Admin row.

## Stored refresh hashes and revocation

User refresh uses Argon2 verification against User.refreshTokenHash. Admin refresh
uses `createHash('sha256').update(token).digest('hex')` and compares the digest in
an atomic database update. The admin token includes a random jti and a signature;
this is a high-entropy credential, unlike a human-chosen password. Continue using
the password-hashing function for passwords.

Neither implementation stores the raw refresh token in the database. A stored hash
is not accepted as a bearer credential by the API.

There is no Session model in the current schema. Each identity holds one refresh
hash. Multi-device login management and per-device logout would require additional
storage and service behavior. Admin rotation rejects an old credential but does
not keep token-family history or revoke the current token when an old one reappears.

Revoking/replacing a refresh credential blocks future refresh using that credential.
It does not automatically invalidate already-issued access JWTs. Deleted admins
lose access through the live authorization lookup; deleted users can still pass
the current user access guard until their JWT expires.
