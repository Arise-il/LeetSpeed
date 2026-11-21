# Common conventions

## Purpose

This area documents API rules shared by every feature. It keeps error responses, list responses, and enum values predictable for frontend clients.

## How it works

The global exception filter turns application, validation, and known database errors into the common error envelope. Future list endpoints should use the pagination convention, and modules should convert database enum values to lowercase only when building API responses.

`dto/pagination-query.dto.ts` validates shared `page` and `limit` query fields. `pagination.ts` converts them into Prisma `skip` and `take` values and builds the list response. `enum-mapper.ts` accepts explicit per-module mapping records; it does not blindly change string casing.

## Endpoints

This shared area does not expose endpoints of its own.

## Data model

It does not own Prisma models. Feature services use these conventions when they read and return Prisma data.

## Rules

1. Every API error has the shape `{ "error": { "code", "message" } }`.
2. Lists use `{ data, page, limit, total }`, with `page` starting at 1 and `limit` capped at 100.
3. Prisma enums remain uppercase in the database; API payloads use lowercase values.
4. Controllers do not access `PrismaService` directly.
5. Feature modules own their enum maps, such as a future `rooms/room.mapper.ts`; they use the shared enum functions to apply those explicit maps.

## Decisions / Contract concerns

Validation errors currently use the `BAD_REQUEST` code by team decision. This differs from the roadmap's original `VALIDATION_ERROR` default and should remain consistent across future endpoints.

## Try it

Start the API, then request an invalid future DTO payload. The response should be a `400` error envelope. Use the API Swagger UI at `/docs` to inspect documented routes.
