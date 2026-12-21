# Login and email

## Google sign-in

Use a Google OAuth **Web application** client. Configure the consent screen for
email and profile access. Add test users while the app is in testing. Register
the exact redirect URI for the environment, including scheme, port and path.
The server starts the redirect, so this flow needs no browser JavaScript client.

| Environment | Site origin | Authorized redirect URI |
| --- | --- | --- |
| Local HTTPS | `https://localhost` | `https://localhost/api/auth/google/callback` |
| Vite with API proxy | `http://localhost:5173` | `http://localhost:5173/api/auth/google/callback` |
| Production example | `https://app.example.com` | `https://app.example.com/api/auth/google/callback` |

Replace the example host with your own. Set both `FRONTEND_URL` and
`CORS_ORIGIN` to the site origin without a trailing slash. Set
`GOOGLE_CALLBACK_URL` to the matching redirect URI. Keep `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, JWT secrets and mail credentials in server configuration.
Never put credentials in a `VITE_*` variable. Use dummy Google values for offline tests.

1. The login button opens `GET /api/auth/google`. The server stores random state
   against a separate HttpOnly browser cookie for five minutes. Only the latest
   attempt in that browser can finish.
2. `GET /api/auth/google/callback` consumes the attempt before exchanging the
   code. Google must supply a verified email. A matching local email cannot
   silently link two accounts.
3. The API sets a refresh cookie and redirects to **`/auth/google/callback`**.
   This is the React page. It calls refresh to get the access token, then opens
   the home page. No session token travels in the redirect URL.
4. Failures redirect to `/login?oauthError=…` with `GOOGLE_AUTH_CANCELLED`,
   `ACCOUNT_ALREADY_EXISTS`, `ACCOUNT_RESTRICTED` or `GOOGLE_AUTH_FAILED`.

Pending attempts live in one API process (maximum 4,096). Restarting the API
requires starting sign-in again. Multiple replicas would need shared state.

## Sessions and proxies

All POST routes below use the `/api/auth` prefix. Browser requests must use
the configured origin. Non-browser requests without Origin or fetch metadata
are accepted. Compose enables `TRUST_NGINX` for one private proxy hop. Nginx
overwrites forwarded addresses and protocol. Keep the backend port private.
Leave proxy trust disabled for direct development.

| POST | Input | Result |
| --- | --- | --- |
| `/signup` | username, email, password | 201, sends verification |
| `/resend-verification` | email | 202, sends another link if eligible |
| `/verify-email` | token | 200, verifies the address |
| `/signin` | email, password | 200, returns access token and sets refresh cookie |
| `/refresh` | refresh cookie | 200, returns access token and rotates refresh cookie |
| `/logout` | Bearer access token and refresh cookie | 200, ends the session and clears cookies |
| `/forgot-password` | email | 202, sends a reset link if eligible |
| `/reset-password` | token, newPassword | 200, revokes refresh and sends a change notification |

Access tokens last 15 minutes. The one-day `refresh_token` cookie is host-only,
HttpOnly, SameSite=Lax and scoped to `/api/auth`. Both login cookies use Secure
in production, including local HTTPS Compose. Direct HTTP development uses
`NODE_ENV=development`. Use credentials on browser requests that need cookies.

## Mail delivery

For local capture, copy the root `.env.example` settings and fill required blanks.
With `COMPOSE_PROFILES=local-mail`, `make up` starts Mailpit. Inspect disposable
messages at <http://127.0.0.1:8025>. SMTP stays inside Docker on `mailpit:1025`.
For a backend running directly on the host, use a separate loopback sink at
`127.0.0.1:1025`. Capture mode requires empty credentials and both TLS flags off.

Production Compose disables capture. Supply `SMTP_HOST`, `SMTP_USER`,
`SMTP_PASSWORD` and a relay-approved `SMTP_FROM` address. Set the port and flags
according to the relay. The API validates the combination during startup.

| Connection | SMTP_PORT | SMTP_SECURE | SMTP_REQUIRE_TLS |
| --- | --- | --- | --- |
| Required STARTTLS | 587 | false | true |
| TLS from connection start | 465 | true | false |

Verification links open `/verify-email?token=…` for 24 hours. Reset links open
`/reset-password?token=…` for 15 minutes. Both use the configured frontend
origin. The current Nginx access log records query strings, including these
tokens and Google callback parameters. Restrict access and redact query
strings before shipping logs. A successful API response does not confirm
delivery. Check the sink or server delivery errors.

## Offline checks

From `backend/app` with dependencies and the Prisma client installed, run
`npm test -- auth-production.spec.ts mail.service.spec.ts` and
`npm run test:e2e -- auth.e2e-spec.ts`. The tests mock mail transport and
Google network calls. To check the complete flow locally, use a disposable
database and Mailpit, verify a new account, sign in, refresh, sign out, then
reset its password. Confirm that used links and old refresh cookies fail.
