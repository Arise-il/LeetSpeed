# Users Module

The Users module handles user profiles and user search.

## Responsibilities

- Retrieve public user profiles.
- Retrieve the authenticated user's own profile.
- Update the authenticated user's username.
- Search users with pagination.
- Manage user avatars.

## Profile Responses

### Public Profile

Exposes:
- User ID
- Username
- Avatar URL
- Elo rating
- Statistics (matches played, wins, losses)

Does not expose email, password hashes, or refresh token hashes.

### Own Profile

Includes public profile fields, plus:
- Email
- Role
- Account status
- Account creation date

## Statistics

- `matchesPlayed`: Number of participations in finished matches.
- `wins`: Number of finished matches won by the user.
- `losses`: Finished matches played minus wins.

## Search

User search supports:
- Optional username search (case-insensitive).
- Pagination using `page` and `limit`.
- Maximum page size of 100.

## Avatar Management

`POST /api/users/me/avatar` requires an access token and accepts one multipart field named `file`.
The upload is limited to 2 MB and accepts JPEG, PNG, or WebP. The backend checks the
detected file signature and requires it to match the multipart MIME type before saving.

Files use generated names and are stored under `UPLOAD_DIR`; the backend serves that
directory at `/uploads`. A successful response is `{ "avatarUrl": "/uploads/<filename>" }`.
When an avatar is replaced, the database is updated first, then an old local `/uploads/`
file is removed. If the lookup or database update fails, the newly written file is removed.
