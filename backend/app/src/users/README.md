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

Avatar uploads support JPEG, PNG, and WebP images, with a maximum file size of 2 MB.

Avatar files are stored locally using the configured `UPLOAD_DIR`.
