# LeetSpeed on Linux

Use the repository root for all commands. Run local modes on a workstation.
Run VPS commands only in the intended server checkout. The deployment helper
uses a local Docker socket and never opens an SSH connection, fetches changes,
switches commits or requests a certificate.

## Choose a mode

| Command | Application | Mailpit | Compose project |
| --- | --- | --- | --- |
| `make dev` | http://localhost:5173 | http://127.0.0.1:8026 | `leetspeed-dev` |
| `make prod` | https://localhost | http://127.0.0.1:8025 | `leetspeed-prod` |
| `make deploy MODE=prod TARGET=vps RELEASE=<full-sha>` | Public HTTPS | External SMTP | `leetspeed-vps` |

The names are stable across releases. Each project has its own PostgreSQL and
upload volumes. Use one checkout per environment on a host. Two checkouts
running the same mode on one Docker daemon would share that mode's project.
If you already have data from an earlier Compose installation, identify its
project and volumes first. A new name creates separate storage. Plan and
verify a backup and restore before switching traffic.

### Local setup

Install Git, GNU Make, Bash, Docker Engine with a working local daemon and
Compose v2.24.4 or newer. Ensure the daemon supports the configured resource
limits. The dev compiler and API share a 1536 MiB container limit. Allow
additional memory and disk for builds, PostgreSQL and the UI.

Copy `.env.example` to `.env` only if absent. Fill the required blanks. Use
independent random values from `openssl rand -hex 32` for passwords and signing
secrets. Dummy Google credentials suffice for password-only local tests.
Keep the template's local mail settings. Both modes use Mailpit and override
the browser origin, CORS origin and callback URL to match the table.

```sh
make help
make dev
make status MODE=dev
make logs MODE=dev
# Ctrl+C stops following logs.
make prod
make status MODE=prod
make down MODE=dev
make down MODE=prod
```

- Vite proxies API requests, uploads and Socket.IO to Nest inside Docker.
  Change a React component under `frontend/src` and watch the page update.
  Change a service under `backend/app/src` and wait for Nest to recompile.
  Run `make dev` again after changing dependencies, Prisma, build configuration
  or top-level source entries. Generated Prisma code stays in the image.
- Local production runs compiled Nest and serves the React build through Nginx.
  Expect a self-signed certificate warning. Use separate browser profiles when
  running both modes because browser cookies can be shared across ports.
- `make deploy MODE=dev` and `make deploy MODE=prod` select the corresponding
  local workflow. Supply selectors on the Make command line. Deployment with
  no mode fails. Mode-specific shutdown preserves named volumes.
- The original `make up`, bare `make logs` and bare `make down` still use the
  original Compose project. Stop conflicting listeners before using local
  production. The new commands start only the application dependency graph.
  They do not start Grafana, exporters or host monitoring mounts.
- Run the [isolated browser suite](../../tests/smoke/README.md) on a test
  machine against the release commit. It creates its own data and services.

## Prepare a VPS

1. Use a maintained Linux installation with time synchronization, the tools
   above, Python 3, OpenSSL, curl, tar, GNU sed and a scheduler. Verify
   `docker info`, `docker compose version` and free disk space. Budget for
   builds, two release versions, database growth, uploads and backups.
2. Use a dedicated deployment account with key-based SSH. Restrict Docker
   access to trusted operators. Keep a recovery console available and test a
   second login before changing SSH or firewall rules.
3. Point the site's DNS A record at the server. Publish AAAA only for working
   IPv6. Check resolution from outside the server. Permit administrative SSH
   from trusted sources and inbound TCP 80 and 443 for Nginx and HTTP-01.
   Check both provider and host firewalls, including Docker forwarding rules.
   Keep database, API, Vite, mail capture and metrics ports private. Verify
   externally after deployment. Ensure ports 80 and 443 are free for first use.
4. Keep one stable, private checkout for the deployment. Record the current
   commit and image IDs before upgrades. Obtain the approved full 40-character
   SHA independently from release review. Fetch the approved revision and
   inspect its migration changes before switching. Stop on local modifications.
   Never discard local work or deploy a moving branch name.

```sh
git status --short
git rev-parse HEAD
git fetch origin
# Set RELEASE to the reviewed full SHA. On upgrades record PREVIOUS first.
git show --no-patch --oneline "${RELEASE:?}"
git diff --stat "${PREVIOUS:?}" "$RELEASE" -- backend/app/prisma
```

Skip the comparison on first install. On upgrades complete the backup below
before switching revisions. Use a clean checkout without stray ignored files
in build contexts. A Git pin fixes source and lockfiles. Base image tags may
move, so retain the last known working images and record their digests as well.

## Configuration and TLS

Copy `.env.production.example` to `.env.production` once, protect it with
`chmod 600` and populate it using a private editor or secret manager. Never
commit or paste rendered Compose configuration. Keep separate protected copies
of the settings and certificate state. Use a clean operator shell without
exported application variables that could override the file.

- Set a lowercase public `SERVER_NAME` and monitored `ACME_EMAIL`.
  Set `FRONTEND_URL` and `CORS_ORIGIN` to the same HTTPS origin without a
  trailing slash. Register that origin plus `/api/auth/google/callback` as
  `GOOGLE_CALLBACK_URL`. Supply the Google web client's ID and secret.
- Generate distinct `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DB_PASSWORD`,
  `APP_DB_PASSWORD`, `POSTGRES_EXPORTER_PASSWORD` and `GRAFANA_PASSWORD`.
  Use hexadecimal database passwords. Preserve existing credentials on upgrade.
  Editing an environment file does not rotate initialized database roles.
- Configure the verified sender, relay host and both SMTP credentials.
  Use port 587 with `SMTP_SECURE=false` and `SMTP_REQUIRE_TLS=true`, or 465
  with the opposite flags. See the [login guide](../../backend/app/src/auth/README.md).
- Treat the historical TLS key in Git as compromised. Replace it anywhere it
  was used. Nginx currently logs query strings that can include authentication
  tokens. Restrict log access and address this exposure before public use.
  The Make log viewer masks query strings, but stored logs remain sensitive.

Use this Bash function for maintenance. Keep the same project name for the
application, certificates, backup and rollback.

```bash
vps_compose() {
  docker compose -p leetspeed-vps --env-file .env.production \
    -f docker-compose.yml -f docker-compose.production.yml "$@"
}
vps_compose config -q
```

On first install only, review the CA terms and obtain authorization before
running `COMPOSE_PROJECT_NAME=leetspeed-vps make cert-bootstrap`. It temporarily
publishes port 80 and contacts the CA. Verify the serving pair exists in
`.acme/serving`. Preserve ownership and permissions. Schedule
`COMPOSE_PROJECT_NAME=leetspeed-vps make cert-renew` twice daily from the
checkout and monitor failures. See [certificate operations](../../nginx/README.md).

## Pre-upgrade backup

Schedule downtime. Stop writes and keep PostgreSQL running. Use a fresh
private backup directory outside the checkout. Back up the database, uploads,
settings and the full `.acme` directory together. Use appropriate privileges
for the certificate files. Encrypt and copy the backup off-host.

```bash
set -euo pipefail
umask 077
backup=$(mktemp -d "$HOME/leetspeed-backup.XXXXXXXX")
git rev-parse HEAD > "$backup/revision"
vps_compose images > "$backup/images"
vps_compose stop nginx backend
vps_compose exec -T database pg_dump -U postgres -Fc transcendence > "$backup/database.dump"
vps_compose run --rm --no-deps -T --entrypoint tar backend \
  -C /app/uploads -cf - . > "$backup/uploads.tar"
tar -tf "$backup/uploads.tar" >/dev/null
vps_compose exec -T database pg_restore --list < "$backup/database.dump" >/dev/null
```

Before relying on the backup, restore it into an isolated PostgreSQL 18
instance with the application role provisioned. With a separate Compose
project selected, create an empty database owned by `app_user` using
`createdb -U postgres -O app_user restore_test`. Run
`pg_restore -U postgres --exit-on-error --no-owner --role=app_user -d restore_test`
with the dump on stdin. Extract uploads into an empty test directory.
Compare record counts, migration history and representative avatar files.
Stop if the backup or recovery check fails.

## Start the pinned release

```bash
git switch --detach "${RELEASE:?}"
test "$(git rev-parse HEAD)" = "$RELEASE"
vps_compose config -q
make deploy MODE=prod TARGET=vps RELEASE="$RELEASE"
make status MODE=prod TARGET=vps
vps_compose exec -T nginx nginx -t
make logs MODE=prod TARGET=vps
```

The helper checks the clean checkout, release SHA, configuration and serving
files. Only this explicit VPS deployment selects the public Nginx override.
The migration job applies pending Prisma migrations before the API starts.
Expect a successful migration exit and healthy database, backend and proxy.
Inspect any migration failure before retrying. Never run demo seeding on a VPS.

Verify trusted TLS, HTTP redirects, direct page reloads, sign-in, refresh,
uploads and a two-player race with authorized test accounts. Check external
email and OAuth only with authorization. For a planned shutdown use
`make down MODE=prod TARGET=vps`. Keep all persistent volumes.

## Rollback

1. Stop new traffic and writes. Preserve the failed revision's logs and take
   a separate recovery backup before reverting. Check which migrations actually
   completed against the previous release's requirements.
2. If the current database remains compatible, restore the previous approved
   checkout and compatible settings. Set `RELEASE` to the recorded previous
   full SHA and repeat the pinned startup and verification commands. Keep the
   same project name, database, uploads and valid TLS pair. For a release
   predating the helper, use that version's documented Compose commands with
   the same explicit project name and verify its migration behavior first.
3. If compatibility is unknown or a destructive migration ran, stop. Prefer
   a reviewed forward repair. Otherwise restore the tested database and uploads
   together into **new** storage, reconcile subsequent writes and get approval
   for any data loss before switching traffic. Keep the original storage intact.
4. Confirm login, known records, uploads, multiplayer and certificate renewal
   before reopening traffic. Never use `make fclean`, volume deletion, a Prisma
   reset or edits to historical migrations as a rollback mechanism.
