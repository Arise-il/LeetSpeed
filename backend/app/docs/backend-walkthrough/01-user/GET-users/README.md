# GET /users

[User journey](../README.md) · Next: [user refresh](../POST-refresh/README.md)

Sources: [AppController](../../../../src/app.controller.ts),
[AppService](../../../../src/app.service.ts), and
[user strategy](../../../../src/auth/Auth-jwt.strategy.ts).

```http
GET /users
Authorization: Bearer <user-access-JWT>
```

```text
@Controller() + @Get('users') → /users
  └─ @UseGuards(JwtGuard)
      ├─ User access authentication fails → 401
      └─ AppController.getUsers()
          └─ AppService.getUsers()
              └─ prisma.user.findMany({ select: ... })
                  └─ Selected rows → JSON array, 200
```

The guard path is the same as [GET /auth/test](../GET-test/README.md). The controller
then delegates to the service, whose `findMany()` reads User rows.

The `select` object includes id, email, createdAt, and updatedAt. Password hashes
and refresh-token hashes are excluded. There is no `where` filter, pagination,
explicit ordering, or check that the requester is an admin.

Example response:

```json
[
  {
    "id":42,
    "email":"learner@example.com",
    "createdAt":"2026-10-30T12:00:00.000Z",
    "updatedAt":"2026-10-30T12:01:00.000Z"
  }
]
```

`[]` is a valid successful response when no rows match. A database error is a server
failure, not automatically 401. This method does not modify rows.

Every authenticated normal user can currently see every user's email. Authentication
does not imply the existence of a separate privacy/authorization rule. Decide
whether this endpoint is intended as an admin directory or a public player list
before exposing it beyond the intended audience; the guide does not change it.
