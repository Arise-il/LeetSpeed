# Follow one disposable account through the whole journey

[Main guide](../README.md) · [Function index](../04-function-index/README.md)

These are manual learning examples, not a script the assistant has executed. The
last request really deletes a User row: use the disposable account you create in
step 1 as the target. Replace placeholders with your own responses.

## Before starting

Your server needs PostgreSQL, the existing JWT environment variables, and applied
migrations. The admin-refresh column must exist. No secret values belong in these
README files. The project has no admin-signup endpoint: use an administrator already
provisioned through a trusted process with an Argon2 password hash. Signup creates
only ordinary users.

If the configured development database is ready, the normal migration/client steps
are `npx prisma migrate deploy` and `npx prisma generate`. They are separate from
`npm run start:dev`. Review any pending migrations before applying them to a shared
database. These instructions do not claim your local database is currently running.

## 1. Create the test user

```sh
curl -i -X POST http://localhost:3000/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"email":"walkthrough-user@example.com","password":"learning-password-123"}'
```

Expected: 201 and id/email/createdAt. Save the actual returned ID:

```sh
walkthrough_user_id='<ID-from-signup>'
```

Repeating signup with the same normalized email should return 409. Adding a role
field to the request should return 400, not create an admin.

## 2. Sign in as that user

```sh
curl -i -X POST http://localhost:3000/auth/signin \
  -H 'Content-Type: application/json' \
  -d '{"email":"walkthrough-user@example.com","password":"learning-password-123"}'
```

Expected: 201 and user access/refresh tokens. Copy them locally:

```sh
walkthrough_user_access='<accessToken-from-user-signin>'
walkthrough_user_refresh='<refreshToken-from-user-signin>'
```

These are secrets. The strings shown here are placeholders, not usable tokens.

## 3. Access user endpoints

```sh
curl -i http://localhost:3000/auth/test \
  -H "Authorization: Bearer $walkthrough_user_access"

curl -i http://localhost:3000/users \
  -H "Authorization: Bearer $walkthrough_user_access"
```

Expected: 200 with `hello world!`, then 200 with the user list. Omitting the header
should return 401. The list excludes stored hashes but includes email addresses.

## 4. Try deleting with a normal-user token

```sh
curl -i -X DELETE "http://localhost:3000/admin/deleteuser/$walkthrough_user_id" \
  -H "Authorization: Bearer $walkthrough_user_access"
```

Expected: 401. The request must stop before prisma.user.delete runs. Being signed
in as a User does not give Admin permissions, even if IDs overlap.

## 5. Understand user refresh

With jq installed, construct JSON safely from the credential:

```sh
curl -i -X POST http://localhost:3000/auth/refresh \
  -H 'Content-Type: application/json' \
  -d "$(jq -n --arg token "$walkthrough_user_refresh" '{refreshToken: $token}')"
```

Expected: 201 and a new accessToken, but no replacement refreshToken. This access
token expires in 15 seconds in the current code. The earlier signin token retains
its original 10-minute expiry; refreshing does not invalidate it. The stored user
refresh verifier is unchanged.

## 6. Sign in as an existing administrator

```sh
curl -i -X POST http://localhost:3000/admin/signin \
  -H 'Content-Type: application/json' \
  -d '{"email":"your-existing-admin@example.com","password":"your-admin-password"}'
```

Expected with valid existing credentials: 200, accessToken, refreshToken,
expiresIn 600, refreshExpiresIn 28800, and Cache-Control: no-store.

```sh
walkthrough_admin_access='<accessToken-from-admin-signin>'
walkthrough_admin_refresh='<refreshToken-from-admin-signin>'
```

## 7. Rotate the admin refresh credential

```sh
curl -i -X POST http://localhost:3000/admin/refresh \
  -H 'Content-Type: application/json' \
  -d "$(jq -n --arg token "$walkthrough_admin_refresh" '{refreshToken: $token}')"
```

Expected: 200 and both replacement tokens. Repeating this exact request with the
old refresh token should return 401. Replace both local variables with the new
values before continuing. The successful replacement access token lasts 10 minutes.

## 8. Delete only the disposable user from step 1

```sh
curl -i -X DELETE "http://localhost:3000/admin/deleteuser/$walkthrough_user_id" \
  -H "Authorization: Bearer $walkthrough_admin_access"
```

Expected: 200 with the deletion message and the disposable user's id/email. Repeating
the request while the admin access token is valid should return 404. Using an admin
refresh token in the Authorization header should return 401.

## 9. Observe the difference between deleted data and token validity

After deletion, signin for the disposable User returns 401 and their refresh request
returns 401. However, GET `/auth/test` with an unexpired user access token can still
return 200 because its guard does not check whether that User exists. It returns
401 once the token expires. This is an existing behavior to understand, not an
immediate-revocation feature.

To compare with admin revocation, read the deleted-admin case in the test suite;
there is no public admin-deletion API in this walkthrough.

## Automated verification already available

[admin-auth.spec.ts](../../../src/admin/admin-auth.spec.ts) exercises the real Nest
controller/guards/JWT checks with mocked database operations. It covers 35 cases,
including lifetimes, body validation, wrong token types, deleted admins, and racing
refresh requests. It does not exercise live PostgreSQL migration/locking behavior.

```sh
npx vitest run src/admin/admin-auth.spec.ts
```

The older root e2e test expects GET `/` to return `Hello World!`, but the current
AppController defines GET `/users`. The older test.sh waits 20 seconds for an initial
user access token to expire, while signin currently issues 10-minute tokens. Those
older checks are not evidence that the current API behavior matches their expectations.
