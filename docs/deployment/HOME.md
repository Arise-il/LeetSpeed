# Host LeetSpeed on a permanent domain

Use `TARGET=home` for a locally managed named Cloudflare Tunnel. Players use the
same HTTPS hostname after restarts. The connector forwards requests over a
dedicated Docker network to Nginx. PostgreSQL, mail, metrics and the admin paths
have no public route. Local development, direct VPS hosting and temporary demos
keep their own targets and data.

## Set up the hostname and credentials

1. On a trusted administration machine, activate your domain in Cloudflare DNS.
   Choose a hostname such as `play.your-domain.tld`. Authenticate, create the
   named tunnel, then route that hostname to its UUID. These commands change
   your Cloudflare account.

   ```sh
   cloudflared tunnel login
   cloudflared tunnel create leetspeed-home
   cloudflared tunnel route dns <tunnel-uuid> play.your-domain.tld
   ```

   The DNS record targets `<tunnel-uuid>.cfargotunnel.com`. Keep the account
   management certificate on the administration machine. Transfer only the
   tunnel-specific JSON to the hosting user. See [Cloudflare's setup guide](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/create-local-tunnel/).

2. On the home Linux machine, store that JSON in a private directory outside
   the checkout. Use mode 0700 for the directory and 0600 for the file. The user
   running Make must own both. Use a real, absolute file path. Keep the host
   awake and allow outbound Cloudflare connectivity, including port 7844.
   Router port forwarding is unnecessary.

3. In a clean checkout of the intended release, run
   `install -m 600 .env.production.example .env.home` **once**. Fill in strong,
   independent database and signing secrets, Google OAuth credentials, and real
   authenticated SMTP settings with TLS. Add these settings to the file and
   replace every example with your own values.

   ```dotenv
   SERVER_NAME=play.your-domain.tld
   FRONTEND_URL=https://play.your-domain.tld
   CORS_ORIGIN=https://play.your-domain.tld
   GOOGLE_CALLBACK_URL=https://play.your-domain.tld/api/auth/google/callback
   TUNNEL_ID=<tunnel-uuid>
   TUNNEL_CREDENTIALS_FILE=/absolute/private/path/<tunnel-uuid>.json
   ```

   Register that exact HTTPS callback URI in the Google web client and use its
   client ID and secret in `.env.home`. Supply an authorized SMTP sender.
   The home target uses Cloudflare edge HTTPS and an internal HTTP origin.
   The launcher writes the ignored file `.env.home.ingress` and mounts it read-only.
   It accepts one hostname and ends with a 404 rule.

## Deploy, restart and stop

Use local Docker with Compose v2.24.4 or newer. Run the following on the home
host, substituting the full SHA of the reviewed release.

```sh
make deploy MODE=prod TARGET=home RELEASE=<full-commit-sha>
make status MODE=prod TARGET=home
make logs MODE=prod TARGET=home
make down MODE=prod TARGET=home
```

Deployment checks the checkout, credential permissions and tunnel ID, exact
origins, callback and mail settings. It starts the connector with a healthy
Nginx dependency and waits for the connector's own readiness check. From
another network, verify the domain, sign-in, email verification, and a live
game. If DNS or OAuth fails, compare the configured hostname and callback
with the provider settings.

Configure Docker to start at boot. For rootless Docker, enable the user's
Docker service and arrange for the user manager to start at boot (lingering).
Keep the checkout, credential path and Docker data on persistent storage.
The application and connector use Docker's `unless-stopped` restart policy.
During boot the edge may briefly report an unavailable origin while the database
and Nginx start. After a reboot check status and test the public URL. An explicit `make down`
removes the containers and networks and keeps the database and avatar volumes.
To resume, use the same deploy command.

## Move to another host

1. On the old host, stop home hosting with the target-specific down command
   above. Keep it stopped throughout cutover. Start only its database and take
   a consistent backup of PostgreSQL and avatars into a private directory.

   ```sh
   docker compose -p leetspeed-home --env-file .env.home -f docker-compose.yml up -d --wait --no-deps database
   make backup MODE=prod TARGET=home BACKUP_DIR=/absolute/private/backups
   make down MODE=prod TARGET=home
   ```

2. Securely transfer the timestamped backup set, the protected settings and
   tunnel JSON to the new host. Use the same release, database credentials,
   signing keys and tunnel UUID. Update the absolute JSON path if needed.
   Keep the backup directory private (0700) and preload `postgres:18`.

3. **Before deploying on the new host**, restore into the unused home project.
   This operation refuses an existing destination. It starts only PostgreSQL.

   ```sh
   make restore MODE=prod TARGET=home BACKUP=/absolute/private/backups/<timestamp> RESTORE_PROJECT=leetspeed-home
   ```

   Compare user and match counts with the source and verify representative
   avatar files in `leetspeed-home_uploads_data`. Then deploy on the new host.
   Reusing the named tunnel keeps the existing DNS record and OAuth callback.
   If cutover fails, stop the new connector before resuming the old host.
   Reconcile any writes accepted after cutover before rolling back.

## Offline test

`bash tests/home/run.sh` validates ingress with the real connector offline and
tests startup, routing, restart, backup and restore using a mock connector and
disposable data. Set `HOME_NO_CPU_LIMITS=1` for rootless Docker installations
without delegated CPU limits. Only the temporary test copy uses this override.
