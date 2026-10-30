# Before the first HTTP request

[Foundations](../README.md) · [Main guide](../../README.md)

Read the sources beside this explanation:
[main.ts](../../../../src/main.ts), [AppModule](../../../../src/app.module.ts),
[PrismaModule](../../../../src/prisma/prisma.module.ts), and
[PrismaService](../../../../src/prisma/prisma.service.ts).

## bootstrap() and application setup

1. `bootstrap()` is the async function called by `await bootstrap()` in main.ts.
2. `NestFactory.create(AppModule, ...)` constructs the application from its module
   graph. The configured Observe instrumentation supplies observability; it is
   not an authentication or authorization guard.
3. `ConfigModule.forRoot({ isGlobal: true })` loads configuration, including the
   project's environment file by default. Never copy real secrets into documentation.
4. Nest builds registered controllers/providers and injects their dependencies.
   JWT strategies register with Passport when their instances are constructed.
5. `app.useGlobalPipes(new ValidationPipe(...))` configures request validation for
   the application. It does not make endpoints require login.
6. `app.listen(process.env.PORT ?? 3000)` initializes the app, including initialization
   hooks, and starts listening. `??` uses 3000 only when PORT is null or undefined.

The three validation options in main.ts matter:

| Option | Effect in DTO-backed handlers |
| --- | --- |
| `whitelist: true` | Uses decorated DTO properties as the allowed field set |
| `forbidNonWhitelisted: true` | Rejects extra fields instead of silently removing them |
| `transform: true` | Produces values/DTO instances using Nest's transformation rules |

This does not automatically trim strings, normalize email addresses, or turn
TypeScript interfaces into validators. The service performs email normalization
after DTO validation. Primitive `@Body('refreshToken')` in user refresh has no DTO
property decorators, unlike admin refresh.
[Nest validation options](https://docs.nestjs.com/techniques/validation)

## Modules and dependency injection

Think of a module as a registration list:

- `imports`: other modules whose exported providers this module uses.
- `controllers`: classes that define HTTP routes.
- `providers`: services, strategies, and guards Nest can instantiate/inject.
- `exports`: providers this module makes available to importing modules.

`AuthModule` registers AuthService and the `jwt` strategy. `AdminModule` registers
AdminService, the `admin-jwt` strategy, and both admin guards. It exports the guards
so another module can use them after importing AdminModule. `JwtModule.register({})`
provides JwtService; signing options are passed explicitly by your services.

`constructor(private readonly prisma: PrismaService)` both declares a property
and asks Nest to supply that dependency using emitted runtime metadata. Explicit
`@Inject(PrismaService)` makes the injection token clear. Nest supplies the instance;
you do not construct a new database client in each HTTP controller method.

`PrismaModule` has `@Global()` and exports PrismaService. Once imported into the
application, that export is globally available. Global availability does not make
Prisma methods into HTTP endpoints or grant users database access.

## PrismaService and lifecycle hooks

`PrismaService extends PrismaClient` inherits generated query methods such as
`prisma.user.create()`. Its constructor builds `PrismaPg` from DATABASE_URL, then
passes the adapter to `super({ adapter })`, the parent constructor.

- `onModuleInit()` calls `$connect()` during module initialization.
- `onModuleDestroy()` calls `$disconnect()` when Nest invokes destruction hooks,
  for example through `app.close()`. Signal-triggered hooks require appropriate
  shutdown configuration; main.ts does not call `enableShutdownHooks()`.

The `!` in `process.env.DATABASE_URL!` only suppresses a TypeScript nullability
warning. It does not verify that a connection string exists or that PostgreSQL is
running. Connection/configuration failures can prevent the application starting.

## What the schema supplies

[schema.prisma](../../../../prisma/schema.prisma) defines separate User and Admin
tables. Each has an auto-incrementing integer ID, unique email, password hash,
nullable refresh-token hash, createdAt, and updatedAt.

`@id`, `@unique`, `@default(...)`, and `@updatedAt` are **Prisma schema attributes**,
not Nest decorators. `@unique` is backed by a database constraint after migration;
it protects against concurrent duplicate emails. `@updatedAt` is maintained by
Prisma writes; arbitrary SQL does not automatically get a Prisma update hook.

`prisma generate` produces a typed client from the schema. `prisma migrate deploy`
applies pending SQL migrations to the configured database. Generating the client
does not create columns. The Admin.refreshTokenHash migration must be applied for
admin signin/refresh to work against a database that predates it.

User signup creates only User rows. Admin IDs and User IDs are independent; User 1
and Admin 1 can be entirely different people. There is no admin-signup or seed
implementation in these authentication routes.
