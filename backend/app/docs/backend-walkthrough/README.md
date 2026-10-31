# Your backend, from signup to admin deletion

This guide follows the code currently in this repository. Start with the foundations,
then follow the numbered user and admin sections. Every implemented API route has
its own folder named with its HTTP method and a README explaining execution order,
decorators, functions, database changes, successful responses, and failure branches.

```text
backend-walkthrough/
├── README.md
├── 00-foundations/
│   ├── README.md
│   ├── startup-and-database/README.md
│   ├── decorators-and-typescript/README.md
│   └── tokens-and-guards/README.md
├── 01-user/
│   ├── README.md
│   ├── POST-signup/README.md
│   ├── POST-signin/README.md
│   ├── POST-refresh/README.md
│   ├── GET-test/README.md
│   └── GET-users/README.md
├── 02-admin/
│   ├── README.md
│   ├── POST-signin/README.md
│   ├── POST-refresh/README.md
│   └── DELETE-user/README.md
├── 03-complete-example/README.md
└── 04-function-index/README.md
```

The main journey is:

```text
Application starts and connects to PostgreSQL
  └─ User signs up → User row with a password hash
      └─ User signs in → user access JWT + user refresh JWT
          ├─ User calls protected GET endpoints
          ├─ User refreshes an expired access credential
          └─ User tries an admin operation → 401

Separately provisioned administrator signs in
  └─ Admin access JWT + admin refresh JWT
      ├─ Refresh → verify and replace refresh credential
      └─ Delete a user
          ├─ Authenticate the admin access JWT
          ├─ Authorize against the current Admin table
          ├─ Parse the target user ID
          └─ Delete the User row → 200, or missing user → 404
```

## Reading order and endpoint map

| Read | Method and path | Success | Entry point |
| --- | --- | --- | --- |
| 0 | Shared concepts | — | [Foundations](00-foundations/README.md) |
| 1 | POST /auth/signup | 201 | [Signup](01-user/POST-signup/README.md) |
| 2 | POST /auth/signin | 201 | [User signin](01-user/POST-signin/README.md) |
| 3 | GET /auth/test | 200 | [Test authentication](01-user/GET-test/README.md) |
| 4 | GET /users | 200 | [Read users](01-user/GET-users/README.md) |
| 5 | POST /auth/refresh | 201 | [User refresh](01-user/POST-refresh/README.md) |
| 6 | POST /admin/signin | 200 | [Admin signin](02-admin/POST-signin/README.md) |
| 7 | POST /admin/refresh | 200 | [Admin refresh](02-admin/POST-refresh/README.md) |
| 8 | DELETE /admin/deleteuser/:id | 200 | [Delete user](02-admin/DELETE-user/README.md) |

There are no PUT or PATCH routes in the current controllers. Their meanings are
explained in the foundations; this guide does not invent endpoints.

## Important differences in your current code

| Behavior | User flow | Admin flow |
| --- | --- | --- |
| Identity table | User | Admin |
| Access lifetime after signin | 10 minutes | 10 minutes |
| Access lifetime after refresh | **15 seconds** | 10 minutes |
| Refresh lifetime | 1 day | 8 hours from each issuance |
| Refresh rotation | No | Yes, atomic replacement |
| Stored refresh verifier | Argon2 hash | SHA-256 digest |
| Live account check on protected GET/delete | No in user strategy | Yes in authorization guard |
| Access issuer/audience/type checks | No explicit application checks | All required |
| Separate sessions/device history | None | None |

Both tables hold one refresh-token hash per account. Neither flow has a logout API.
Tokens are returned as JSON; these endpoints do not set cookies. These are facts
about this implementation, not features a JWT or Prisma provides automatically.

Finish with the [complete request sequence](03-complete-example/README.md) and use
the [function index](04-function-index/README.md) to find any helper you encounter.
