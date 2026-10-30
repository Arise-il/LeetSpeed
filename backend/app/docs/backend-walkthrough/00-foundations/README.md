# Start here: the pieces of one request

[Back to the guide](../README.md)

A client sends an HTTP request. NestJS matches its method and URL to a controller
method. The controller passes work to a service. Prisma lets that service query
PostgreSQL. The result travels back as an HTTP response.

For example, `POST /auth/signup` combines the controller prefix `auth` with the
method path `signup`. The TypeScript method happens to be named `signup`; routing
comes from decorators, so changing only the method name would not change the URL.

## HTTP methods

| Method | Usual purpose | Your current example |
| --- | --- | --- |
| GET | Read a resource | GET /users |
| POST | Create something or submit an action | POST /auth/signup, POST /admin/refresh |
| PUT | Replace a resource representation | No implemented route |
| PATCH | Partially update a resource | No implemented route |
| DELETE | Remove a resource | DELETE /admin/deleteuser/:id |

The HTTP verb does not provide permissions. A DELETE endpoint needs guards just as
a sensitive GET endpoint does. Also distinguish an HTTP method (`POST`) from a
class method (`AdminService.signin()`) and a Prisma method (`admin.findUnique()`).

A request has several independent parts:

```http
DELETE /admin/deleteuser/42
Authorization: Bearer <admin-access-JWT>
```

Here `42` is the target User ID from the URL. The JWT identifies the acting
administrator. Those are different identities, even if their integer IDs coincide.
For POST requests, JSON fields go in the body and `Content-Type: application/json`
tells the server how to parse it. `Authorization` and `Content-Type` are headers.

## Execution order in this application

```text
HTTP parsing and route matching
  → guards: identify caller and authorize operation
  → pipes: validate/transform handler arguments
  → controller method
  → service method
  → database/crypto helpers as called by that service
  → return value becomes HTTP response
```

This is a simplified view of the stages relevant to these endpoints; Nest also
supports middleware, interceptors, and exception filters. Guards run before pipes.
Consequently, unauthenticated DELETE `/admin/deleteuser/abc` gets 401 before the
integer parser can return 400. An authenticated, authorized admin reaches that parser.
[Nest guard lifecycle](https://docs.nestjs.com/guards)

An exception stops the remaining normal steps. `UnauthorizedException` produces
401, `ForbiddenException` produces 403, `NotFoundException` produces 404, and
`ConflictException` produces 409. DTO or parameter validation normally produces
400. Unexpected database/configuration/programming failures are not automatically
authentication errors; an unhandled request error normally becomes 500.

## Files to understand first

1. [Startup and database](startup-and-database/README.md): modules, dependency
   injection, environment variables, Prisma, and lifecycle hooks.
2. [Decorators and TypeScript](decorators-and-typescript/README.md): every decorator
   used in the request paths, plus syntax such as `async`, `!`, and type predicates.
3. [Tokens and guards](tokens-and-guards/README.md): what gets verified, by whom,
   and the difference between authentication and authorization.

Then continue to [user signup](../01-user/POST-signup/README.md).
