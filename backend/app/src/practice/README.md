# Practice Module

## Purpose

The Practice module supplies passage text for the local practice page. It reads
paragraphs from the shared `Paragraph` table and groups them by difficulty.
Practice results are not submitted or saved by this module.

## How it works

`PracticeController` exposes `GET /api/practice/passages`. `PracticeService` reads
the English paragraphs, drops empty or whitespace-only rows, and groups the
remaining text into `easy`, `medium`, and `hard` arrays. The frontend selects and
regenerates passages locally from this pool.

## Endpoints

| Method | Path | Auth | Role | What it does |
|---|---|---|---|---|
| GET | `/api/practice/passages` | Bearer token | User | Returns practice passages grouped by difficulty |

### `GET /api/practice/passages`

Returns all nonempty English passages in this shape:

```json
{
  "easy": ["the sun is warm and the sky is blue"],
  "medium": ["steady practice improves confidence and accuracy"],
  "hard": ["asynchronous communication requires synchronization"]
}
```

The response always contains all three keys. If the database has no nonempty
English passage for a difficulty, the endpoint returns `503` with
`PRACTICE_PASSAGES_UNAVAILABLE`. Errors also include `401 UNAUTHENTICATED` when the
access token is missing or invalid.

## Data model

Reads `Paragraph.text`, `Paragraph.difficulty`, and `Paragraph.language`. No schema
change or result record is required.

## Rules

1. Only English (`language: "en"`) paragraphs are returned because the response
   contract does not include a language field.
2. Empty and whitespace-only text is excluded. Text is otherwise returned exactly
   as stored so typing spaces and punctuation remain unchanged.
3. At least one passage for each difficulty is required for a successful response.
4. Duration, difficulty selection, numbers, punctuation, custom text, and retry
   selection remain frontend concerns. Retrying can reuse this passage pool without
   making another request.
5. Practice attempts are not persisted.

## Decisions / Contract concerns

- The endpoint returns all available English passages, ordered by paragraph ID, to
  let the frontend choose and regenerate locally.
- The current response has no language field, so other languages are omitted.

## Try it

```sh
curl -H 'Authorization: Bearer <access-token>' \
  http://localhost:3000/api/practice/passages
```
