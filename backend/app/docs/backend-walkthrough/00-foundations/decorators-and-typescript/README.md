# Decorators, metadata, and TypeScript syntax

[Foundations](../README.md) · [Main guide](../../README.md)

A decorator usually attaches metadata to a class, method, or parameter. Nest reads
that metadata when building routes and handling requests. Writing `@Post()` does
not immediately execute the method, and `@AdminPublic()` does not itself validate
or bypass anything until a guard reads its metadata.

## Decorators used by your backend

| Decorator | Attached to | Meaning here |
| --- | --- | --- |
| `@Module({...})` | Module class | Registers imports, controllers, providers, exports |
| `@Global()` | PrismaModule | Makes its exported provider globally available after registration |
| `@Injectable()` | Services, guards, strategies | Marks a class for Nest dependency-injection metadata; it still needs registration |
| `@Inject(Token)` | Constructor parameter | Explicitly identifies which dependency to inject |
| `@Controller('auth')` | Controller class | Adds the `/auth` route prefix |
| `@Controller()` | AppController | Uses no extra prefix, so `@Get('users')` is `/users` |
| `@Post('signin')` | Handler method | Maps POST requests to that handler |
| `@Get('test')` | Handler method | Maps GET requests to that handler |
| `@Delete('deleteuser/:id')` | Handler method | Maps DELETE and declares an `id` URL parameter |
| `@Body()` | Handler argument | Supplies the parsed body; its DTO class guides validation |
| `@Body('refreshToken')` | Handler argument | Supplies only that body field; no DTO is defined on the user-refresh handler |
| `@Param('id', ParseIntPipe)` | Handler argument | Reads the URL parameter, then parses it as an integer |
| `@UseGuards(...)` | Controller or handler | Registers guards to run before handler argument pipes |
| `@HttpCode(200)` | Admin POST handler | Overrides Nest's usual POST success status of 201 |
| `@Header('Cache-Control', 'no-store')` | Admin token handler | Adds a response header instructing caches not to store the response |
| `@AdminPublic()` | Admin signin/refresh | Writes the metadata flag that both admin guards inspect |

`ParseIntPipe` is a pipe class passed to `@Param`; it is not a decorator. In these
controllers, no `@Put()` or `@Patch()` route exists.

The class-validator decorators in your DTOs have these roles:

| Decorator | Runtime check |
| --- | --- |
| `@IsEmail()` | Value satisfies the validator's email-format rules |
| `@IsString()` | Value is a string |
| `@IsNotEmpty()` | Value is not empty, null, or undefined; it does not trim whitespace |
| `@MinLength(8)` | Signup password has at least 8 characters |
| `@MaxLength(128)` | Signup password has at most 128 characters |
| `@MaxLength(4096)` | Admin refresh input is at most 4096 characters |

DTO validation runs because main.ts installs ValidationPipe. The decorators describe
input rules; they do not query the database or verify passwords/JWT signatures.

## The custom public decorator, step by step

Source: [admin-public.decorator.ts](../../../../src/admin/admin-public.decorator.ts).

```ts
export const ADMIN_PUBLIC_ROUTE = 'admin:public';
export const AdminPublic = (): MethodDecorator =>
  SetMetadata(ADMIN_PUBLIC_ROUTE, true);
```

1. `AdminPublic()` returns a method decorator produced by Nest's `SetMetadata`.
2. Applying it attaches the key `admin:public` with value `true` to the handler.
3. The guard receives `ExecutionContext`, which describes the current request/handler.
4. `context.getHandler()` returns the selected controller function.
5. `reflector.get<boolean>(ADMIN_PUBLIC_ROUTE, handler)` reads its flag.
6. A true flag makes that guard return true before its normal checks.

Both admin guards do this. Admin refresh still verifies its refresh token inside
the service. The decorator is not a browser-controlled field, and sending
`{"admin:public": true}` cannot mark a route public.

## TypeScript and JavaScript you encounter

| Syntax/function | Meaning |
| --- | --- |
| `async` / `await` | A function returns a Promise; await waits for a result or throws its rejection |
| `Promise.all([a, b])` | Starts both async operations and waits for both; not a database transaction |
| `private` | Limits member access in TypeScript; does not implement HTTP authorization |
| `readonly` | Prevents TypeScript reassignment of the property; does not freeze its object |
| `extends` / `super(...)` | Inherit behavior / call the parent constructor or method |
| `implements CanActivate` | Type-check that a class satisfies the guard interface |
| `email!: string` | Definite-assignment assertion; does not validate an incoming email |
| `process.env.X!` | Non-null assertion; does not check the environment at runtime |
| `user?.role` | Optional chaining: returns undefined if user is null/undefined |
| `a ?? b` | Use b when a is null or undefined |
| `unknown` | Requires narrowing before accessing properties safely |
| `as Record<string, unknown>` | A compile-time assertion, not a runtime validation |
| `value is AdminTokenPayload` | Type predicate: a true result lets TypeScript narrow the value |
| `Number.isInteger(x)` | Tests integer-valued numbers; does not require positivity |
| `Number.isSafeInteger(x)` | Also excludes numbers outside JavaScript's safe integer range |
| `trim().toLowerCase()` | Remove surrounding whitespace, then normalize letter case |
| `throw new ...Exception()` | Stop execution and let Nest translate the exception into a response |

The checks inside `isAdminTokenPayload()` provide runtime protection. Its TypeScript
return annotation alone would not. Likewise, the user strategy's inline payload
type annotation does not validate a request at runtime.

Pipes execute before the controller method but after guards. A parsing failure
prevents the service call. [Nest pipes](https://docs.nestjs.com/pipes)
