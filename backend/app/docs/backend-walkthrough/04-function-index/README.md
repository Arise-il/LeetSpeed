# Function and decorator lookup

[Main guide](../README.md)

Use this page when you see a name in the code and want to know who calls it and why.

## Startup and modules

| Name | Called by / purpose | Explanation |
| --- | --- | --- |
| bootstrap() | main.ts starts the Nest app | [Startup](../00-foundations/startup-and-database/README.md) |
| NestFactory.create() | bootstrap constructs module/provider graph | [Startup](../00-foundations/startup-and-database/README.md) |
| ConfigModule.forRoot() | AppModule configures environment loading | [Startup](../00-foundations/startup-and-database/README.md) |
| JwtModule.register() | Auth/Admin modules provide JwtService | [Startup](../00-foundations/startup-and-database/README.md) |
| app.useGlobalPipes() | bootstrap installs DTO validation | [Decorators](../00-foundations/decorators-and-typescript/README.md) |
| app.listen() | initializes/listens on configured port | [Startup](../00-foundations/startup-and-database/README.md) |
| PrismaService constructor | injects PostgreSQL adapter into PrismaClient | [Startup](../00-foundations/startup-and-database/README.md) |
| onModuleInit() / $connect() | Nest initialization connects Prisma | [Startup](../00-foundations/startup-and-database/README.md) |
| onModuleDestroy() / $disconnect() | Nest destruction hook disconnects Prisma | [Startup](../00-foundations/startup-and-database/README.md) |

The Observe instrumentation in AppModule is monitoring configuration, not part of
the account/token authorization decisions described here.

## User methods

| Name | Caller and work | Read |
| --- | --- | --- |
| AuthController.signup() | POST handler delegates DTO | [Signup](../01-user/POST-signup/README.md) |
| AuthService.signup() | Hash password, insert selected user fields, translate P2002 | [Signup](../01-user/POST-signup/README.md) |
| AuthController.signin() | POST handler delegates signin DTO | [Signin](../01-user/POST-signin/README.md) |
| AuthService.signin() | Find user, verify password, sign tokens, save refresh verifier | [Signin](../01-user/POST-signin/README.md) |
| AuthService.saveRefreshToken() | Private helper hashes token and updates User | [Signin](../01-user/POST-signin/README.md) |
| AuthController.refresh() | Extract body field and delegate | [Refresh](../01-user/POST-refresh/README.md) |
| AuthService.refresh() | Verify refresh JWT/account/hash, issue access JWT | [Refresh](../01-user/POST-refresh/README.md) |
| JwtGuard / inherited canActivate() | Invoke the Passport jwt strategy | [GET test](../01-user/GET-test/README.md) |
| JwtStrategy constructor / validate() | Configure verification / create user principal | [GET test](../01-user/GET-test/README.md) |
| AuthController.test() | Return plain greeting after guard succeeds | [GET test](../01-user/GET-test/README.md) |
| AppController.getUsers() | Delegate protected read | [GET users](../01-user/GET-users/README.md) |
| AppService.getUsers() | Select public response fields from User rows | [GET users](../01-user/GET-users/README.md) |

## Admin methods and helpers

| Name | Caller and work | Read |
| --- | --- | --- |
| AdminController.signin() | Public handler delegates validated admin credentials | [Signin](../02-admin/POST-signin/README.md) |
| AdminService.signin() | Verify Admin/password, issue tokens, store refresh verifier | [Signin](../02-admin/POST-signin/README.md) |
| AdminService.issueTokens() | Private helper signs access and refresh JWTs | [Signin](../02-admin/POST-signin/README.md) |
| AdminService.hashToken() | Private helper computes SHA-256 digest | [Signin](../02-admin/POST-signin/README.md) |
| getAdminJwtSecret() | Constructor-time check of JWT_ADMIN_SECRET | [Signin](../02-admin/POST-signin/README.md) |
| AdminController.refresh() | Public-to-access-guards handler delegates refresh DTO | [Refresh](../02-admin/POST-refresh/README.md) |
| AdminService.refresh() | Verify refresh and atomically replace stored verifier | [Refresh](../02-admin/POST-refresh/README.md) |
| isAdminTokenPayload() | Runtime shape/type checks plus a TypeScript type predicate | [Refresh](../02-admin/POST-refresh/README.md) |
| AdminPublic() / SetMetadata() | Attach the public-handler flag read by both guards | [Decorators](../00-foundations/decorators-and-typescript/README.md) |
| AdminJwtGuard.canActivate() | Public check or delegate to Passport | [Delete](../02-admin/DELETE-user/README.md) |
| AdminJwtStrategy constructor / validate() | Configure strict verification / create admin principal | [Delete](../02-admin/DELETE-user/README.md) |
| AdminAuthorizationGuard.canActivate() | Validate principal and query current Admin identity | [Delete](../02-admin/DELETE-user/README.md) |
| AdminController.deleteUser() | Delegate parsed target User ID | [Delete](../02-admin/DELETE-user/README.md) |
| AdminService.deleteUser() | Delete selected User and translate P2025 to 404 | [Delete](../02-admin/DELETE-user/README.md) |

## Library functions you see inside these methods

| Function or API | What it does in this code |
| --- | --- |
| argon2.hash() / verify() | Hash a password/token; check a supplied value against its encoded hash |
| JwtService.signAsync() / verifyAsync() | Sign JWT claims; verify signed credentials using configured options |
| randomUUID() | Give each admin token a distinct random token identifier |
| createHash().update().digest() | Select SHA-256, feed the token bytes, return a hex digest |
| Promise.all() | Wait for both admin token-signing operations |
| ExtractJwt.fromAuthHeaderAsBearerToken() | Build the Bearer-header extractor used by strategies |
| Reflector.get() / context.getHandler() | Read metadata for the chosen handler |
| context.switchToHttp().getRequest() | Get the request and its server-assigned principal |
| prisma.*.findUnique() | Look up one identity by unique email or ID; may return null |
| prisma.user.findMany() | Return an array of selected User records |
| prisma.user.create() | Insert a User, respecting database constraints |
| prisma.user.update() | Update one existing User's refresh verifier |
| prisma.admin.updateMany() | Atomic conditional update returning affected-row count |
| prisma.user.delete() | Delete the target record or throw if it does not exist |
| where / data / select | Match records / values to write / fields to return |

All decorators and relevant TypeScript syntax have their own
[reference page](../00-foundations/decorators-and-typescript/README.md).

## Questions you should be able to answer

- Why does successful signup return no JWT?
- Which checks run before a controller method executes?
- Why can an expired access token coexist with a usable refresh token?
- Why is admin refresh public to access guards but still authenticated?
- Where does request.user come from, and can request JSON set its trusted role?
- What does a successful JWT signature check prove, and what does it not prove?
- Why does admin refresh use a conditional update instead of read-then-write?
- Why can a deleted normal user's JWT still pass GET /auth/test temporarily?
- Why does the administrator's ID differ from the target ID in a DELETE URL?
- Why do Prisma generate and migrate deploy do different jobs?

The route walkthroughs contain the answers; use the complete example to trace them
without treating successful compilation as proof of correct authorization.
