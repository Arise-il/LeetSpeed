# Friends API implementation plan

This plan breaks roadmap step 3.2 into small, reviewable steps based on
`LeetSpeed_Friends_API_Contract.pdf`, the implementation decisions below, and the
existing backend conventions.

## Scope

Implement authenticated friend search, incoming requests, sending, accepting,
declining, listing friends, and removing a friend. Do not include room invitations,
WebSocket notifications, outgoing-request cancellation, or presence unless those are
approved separately.

All caller identity comes from the access token. Do not accept the acting user ID in
request bodies or query strings.

## Progress tracker

Check a step only after its stated done conditions are met.

- [x] 3.2.1 Record the API contract decisions
- [x] 3.2.2 Audit the existing friendship schema
- [x] 3.2.3 Define DTOs, response mappers, and shared pagination
- [x] 3.2.4 Create the Friends module and protected routes
- [x] 3.2.5 Send a friend request
- [x] 3.2.6 List pending requests
- [x] 3.2.7 List accepted friends
- [x] 3.2.8 Search players and return relationship state
- [x] 3.2.9 Accept a pending request transactionally
- [x] 3.2.10 Decline a pending request
- [x] 3.2.11 Remove an accepted friend
- [x] 3.2.12 Finish documentation and verify the step

## Endpoint set

Use the routes and behavior from step 3.2 in `Plan.md`. The frontend contract supplies
the player-search route and request field names; DTOs map those fields to the
backend’s domain names.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/friends?page=1&limit=5` | Paginated accepted friends |
| GET | `/api/friends/requests?direction=incoming&page=1&limit=2` | Paginated pending requests; direction defaults to incoming |
| GET | `/api/users/search?search=ali&page=1&limit=10` | Search discoverable players and show relationship state |
| POST | `/api/friends/requests` | Send a request with `{ "receiverUserId": 12 }` |
| POST | `/api/friends/requests/:requestId/accept` | Accept an incoming pending request |
| POST | `/api/friends/requests/:requestId/decline` | Decline an incoming pending request |
| DELETE | `/api/friends/:userId` | Remove an accepted friendship |

**Search query naming:** use `search`, not `username`, alongside `page` and `limit`.
The search route must be registered before `/api/users/:id`, which uses a numeric ID.

## Agreed implementation decisions

- Follow the routes and lifecycle in `Plan.md` step 3.2, including optional
  `direction=incoming|outgoing`. Default direction to `incoming`, so the frontend can
  omit it when loading incoming requests.
- Keep the shared backend pagination format `{ data, page, limit, total }` and its
  existing default and maximum rules. The frontend requests `limit=5` for friends and
  `limit=2` for incoming requests; these are UI page sizes, not new backend defaults.
- Use `search` as the player-search query key. The route is `/api/users/search` and
  must be registered before the numeric `/api/users/:id` route.
- DTOs accept and validate frontend request field names, then map them to internal
  domain names. For example, map `receiverUserId` to the service’s recipient ID;
  keep Prisma/business logic independent of frontend naming.
- Use `eloRating` for backend business logic and map it to frontend `rating` in
  response mappers.
- Keep errors in the backend envelope `{ "error": { "code", "message" } }`.
- Omit `isOnline` until a reliable presence source exists.

## Steps

### 3.2.1 — Record the API contract decisions

- Treat `Plan.md` step 3.2 as the backend route and lifecycle source. Apply the
  decisions in this document for frontend request names, search, pagination, and
  response mapping.
- Record these choices in `src/friends/README.md` when that README is created.
- **Done:** implementation choices are recorded above; this step is checked.

### 3.2.2 — Audit the existing friendship schema

- Inspect `User`, `Friendship`, `FriendshipStatus`, and the existing migrations.
- Confirm that one `ACCEPTED` Friendship row represents the mutual relationship and
  both users’ lists query requester/addressee in either direction.
- Confirm how duplicate and opposing pending requests are prevented under concurrent
  requests. The existing unique `(requesterId, addresseeId)` constraint is directional
  and alone does not prevent the reverse pair.
- Add a new migration only if the approved contract requires a schema change; never
  edit an existing migration.
- **Done when:** the schema strategy and any needed migration are documented, and
  generated Prisma types are current.

### 3.2.3 — Define DTOs, response mappers, and shared pagination

- Add validated DTOs for pagination, `search`, request creation, and route IDs where
  useful. Transform and validate numeric page, limit, user ID, and request ID values.
- Enforce the approved page defaults and maximum limit; return an empty page with
  correct metadata when a page is out of range.
- Confirm the minimum search length, eligible account statuses/roles, and whether a
  non-recipient sees `403` or a not-found response; record the choices in the README.
- Add Friends response mappers so API fields (`userId`, `rating`, relationship
  states) are not coupled to Prisma field names (`id`, `eloRating`, enums).
- Use the pagination response shape approved in step 3.2.1. Do not mix `items` and
  `data` between endpoints.
- **Done when:** DTO and mapper unit tests cover valid inputs, invalid values, and
  lowercase API relationship/status values.

### 3.2.4 — Create the Friends module and protected routes

- Add `src/friends/` with module, controller, service, DTOs, mapper, tests, and README.
- Apply the access-token guard to all Friends routes. Take the current user ID only
  from the authenticated request.
- Add Swagger tags, bearer auth, query/body/parameter descriptions, response shapes,
  and documented error responses for every route.
- **Done when:** the module is wired into the app and the proposed routes appear in
  Swagger with authentication required.

### 3.2.5 — Send a friend request

- Implement `POST /api/friends/requests` using the approved request field name.
- Validate receiver existence, prohibit self-requests, reject already accepted
  friendships, and handle duplicate or opposing pending requests without creating
  duplicate records.
- Set the sender from the access token, return the approved created response, and map
  expected conflicts to the agreed `409` error codes.
- **Done when:** service and e2e tests cover success, missing receiver, self-request,
  already-friends, duplicate request, opposing pending request, and unauthenticated
  access.

### 3.2.6 — List pending requests

- Implement `GET /api/friends/requests` with `direction=incoming|outgoing`, defaulting
  to incoming when omitted.
- Filter by the authenticated addressee or requester and `PENDING`; select only the
  other user’s ID, username, rating, request ID, and creation time.
- Sort newest first and paginate using the approved format. Do not expose emails or
  credential fields.
- **Done when:** tests cover empty, multi-page, out-of-range, and isolation between
  users, including deterministic ordering.

### 3.2.7 — List accepted friends

- Implement `GET /api/friends` by querying `ACCEPTED` relationships where the caller
  is either requester or addressee.
- Map the other participant to the friend response shape and sort alphabetically by
  username.
- Omit `isOnline` unless a reliable presence source exists and is approved.
- **Done when:** tests prove symmetry (each participant sees the other), exclude
  pending/declined rows, paginate correctly, and return no private fields.

### 3.2.8 — Search players and return relationship state

- Implement the approved `/api/users/search` route before `GET /api/users/:id` in the
  existing Users controller, or in another route arrangement that avoids the
  numeric-ID route capturing `search`.
- Accept `search`, `page`, and `limit`; use case-insensitive matching, exclude the
  caller, and apply the approved discoverability and minimum-length rules.
- Return each player’s `userId`, `username`, `rating`, and one lowercase relationship
  state: `none`, `friends`, `outgoing_pending`, or `incoming_pending`.
- Keep the response public-only; never return email or credential fields.
- **Done when:** tests cover each relationship state, self-exclusion, search
  validation, pagination, and private-field exclusion.

### 3.2.9 — Accept a pending request transactionally

- Implement `POST /api/friends/requests/:requestId/accept` for the request recipient
  only.
- Atomically confirm the request is still pending, transition it to `ACCEPTED`, set
  `respondedAt`, and make the mutual friend relation visible to both users.
- Treat repeated or racing accept/decline operations consistently using the approved
  `409` or idempotent behavior.
- **Done when:** tests cover success, wrong recipient, missing request, non-pending
  request, repeated calls, and concurrent state changes.

### 3.2.10 — Decline a pending request

- Implement `POST /api/friends/requests/:requestId/decline` for the request recipient
  only.
- Transition `PENDING` to `DECLINED`, set `respondedAt`, and remove the request from
  incoming results without creating an accepted friendship.
- **Done when:** tests cover success, wrong recipient, missing request, already
  resolved request, and absence from the pending list.

### 3.2.11 — Remove an accepted friend

- Implement `DELETE /api/friends/:userId`, where the path ID is the other user, not
  the caller.
- Remove only the accepted relationship for the caller/other-user pair and return
  the approved `204 No Content` response.
- Decide whether a removed pair may send a new request; document the chosen lifecycle.
- **Done when:** tests cover success, non-friend, missing user, self-removal, and
  symmetry after removal.

### 3.2.12 — Finish documentation and verify the step

- Complete `src/friends/README.md` using the repository README template, including
  endpoint examples, errors, Prisma data, business rules, decisions, and a small
  request lifecycle diagram.
- Run `npm run build`, `npm run lint`, unit tests, and e2e tests. Confirm all routes
  and schemas are present in Swagger.
- Review for access-token-only identity, pagination contract consistency, error
  envelopes, no email/hash leakage, transaction safety, and unchanged historical
  migrations.
- Mark step 3.2 complete in `Plan.md` only when these checks pass.

## Suggested lifecycle

```text
PENDING ── accept ──> ACCEPTED
   └────── decline ─> DECLINED
```

Acceptance makes the relationship visible to both users. Declined requests leave the
incoming pending queue. The contract does not include cancellation of outgoing
requests.
